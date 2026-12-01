import { Prisma } from "@prisma/client";
import { prisma } from "../db.ts";
import { localeOr } from "../i18n/locale.ts";
import { importDoneMail, importFailedMail, type ImportErrorKey } from "../mail/messages.ts";
import { sendQuietly, type MailSender } from "../mail/send.ts";
import { openSecret } from "../two-factor/crypto.ts";
import {
    FATHOM_UNITS,
    FathomError,
    fetchFathomEvent,
    fetchFathomUnit,
    listFathomEvents,
} from "./fathom.ts";
import { fetchUnit, GA4_UNITS } from "./ga4.ts";
import { freshTokens, GoogleError, revokeGoogle, type GoogleTokens } from "./google.ts";
import { firstOwnDay, type ImportDimension, type ImportSource } from "./spans.ts";
import {
    clearWindow,
    DaySums,
    foldDays,
    measuredDays,
    writeRows,
    type DayRow,
    type EventRow,
    type EventTargets,
} from "./store.ts";

// The import job. A GA4 or Fathom import walks its
// source's units over monthly windows. Each window is cleared, written whole
// (every result page summed first), folded to 1,000 values a day, and followed
// by the cursor, so a restart at any point resumes at that window and writes it
// once. A source asking to slow down is waited on; a server or network error is
// retried, and one that does not clear pauses the import, keeping what it has,
// for the hourly tick to resume. At the end the credential is deleted, the days
// actually imported are recorded, and every Admin is told: a failed email
// never undoes a finished import. A refused sign-in fails it and keeps nothing.
// A Plausible import's rows are written by its upload, so the job only
// finishes it.

export type JobDeps = {
    fetch?: typeof fetch;
    sendMail: MailSender;
    appUrl: string;
    now?: () => Date;
    sleep?: (ms: number) => Promise<void>;
    log?: {
        info: (details: object, message: string) => void;
        error: (details: object, message: string) => void;
    };
};

type Cursor = { unit: number; window: number; pauses?: number };
type Credential = { kind: "google"; tokens: GoogleTokens } | { kind: "fathom"; token: string };

const DAY_MS = 86_400_000;
const STALE_MS = 5 * 60_000;
const CONNECTING_MS = 60 * 60_000;
// Waits a source asks for, in one window, before the import pauses.
const MAX_WAITS = 6;
// Retries of a server or network error, with these waits, before it pauses.
const RETRY_WAITS_MS = [5_000, 30_000, 60_000];
// Pauses, about an hour apart, before an import that never gets through fails.
const MAX_PAUSES = 24;
// The earliest day asked for when the person chose none: GA4 properties
// began in 2019, Fathom in 2018. The days actually imported are measured at
// the end, so the months with nothing are not kept as history.
const DEFAULT_FIRST_DAY: Record<Exclude<ImportSource, "plausible">, Date> = {
    ga4: new Date("2019-07-01T00:00:00.000Z"),
    fathom: new Date("2018-01-01T00:00:00.000Z"),
};
const SOURCE_DIMENSIONS: ImportDimension[] = [
    "channel",
    "source",
    "medium",
    "campaign",
    "content",
    "term",
    "referrer",
];
const QUIET = { info: () => {}, error: () => {} };

class ImportFailure extends Error {
    constructor(readonly key: ImportErrorKey) {
        super(key);
    }
}
class Gone extends Error {}
class Pause extends Error {
    constructor(readonly key: ImportErrorKey) {
        super(key);
    }
}

const running = new Set<string>();
const utcDay = (date: Date) =>
    new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));

/** The months from `from` to `to`, each cut to the range. */
export function monthWindows(from: Date, to: Date): { from: Date; to: Date }[] {
    const windows: { from: Date; to: Date }[] = [];
    for (let start = from; start <= to;) {
        const next = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth() + 1, 1));
        const end = new Date(Math.min(next.getTime() - DAY_MS, to.getTime()));
        windows.push({ from: start, to: end });
        start = next;
    }
    return windows;
}

// What an import's unit writes: the dimensions it fills, and whether events.
type Targets = { dimensions: ImportDimension[]; events: EventTargets };

function unitTargets(dimension: ImportDimension | "events"): Targets {
    if (dimension === "events") return { dimensions: [], events: {} };
    if (dimension === "source") return { dimensions: SOURCE_DIMENSIONS, events: null };
    return { dimensions: [dimension], events: null };
}

// Fathom's total also writes the day's page_view events; its events unit
// writes every other event.
function fathomTargets(dimension: ImportDimension | "events"): Targets {
    if (dimension === "events") return { dimensions: [], events: { except: ["page_view"] } };
    if (dimension === "total") return { dimensions: ["total"], events: { only: ["page_view"] } };
    return unitTargets(dimension);
}

function isQuota(error: unknown): error is GoogleError | FathomError {
    return (error instanceof GoogleError || error instanceof FathomError) && error.kind === "quota";
}

// A server error, a timeout or a dropped connection: worth asking again.
function isTransient(error: unknown): boolean {
    if (error instanceof GoogleError || error instanceof FathomError)
        return error.kind === "other" && error.status >= 500;
    if (error instanceof Error)
        return (
            error.name === "TypeError" ||
            error.name === "TimeoutError" ||
            error.name === "AbortError"
        );
    return false;
}

function failureOf(error: unknown): ImportFailure {
    if (error instanceof ImportFailure) return error;
    if (error instanceof GoogleError || error instanceof FathomError) {
        return new ImportFailure(
            error.kind === "auth"
                ? "importSignedOut"
                : error.kind === "quota"
                  ? "importQuota"
                  : "importFailed",
        );
    }
    return new ImportFailure("importFailed");
}

/** Runs an import to its end, or resumes it from its cursor. */
export async function runImport(importId: string, deps: JobDeps): Promise<void> {
    if (running.has(importId)) return;
    running.add(importId);
    try {
        await run(importId, deps);
    } finally {
        running.delete(importId);
    }
}

async function run(importId: string, deps: JobDeps): Promise<void> {
    const now = deps.now ?? (() => new Date());
    const log = deps.log ?? QUIET;
    const record = await prisma.historyImport.findUnique({
        where: { id: importId },
        include: { credential: true },
    });
    if (!record || (record.status !== "queued" && record.status !== "running")) return;
    const source = record.source as ImportSource;
    const cursor: Cursor = (record.cursor as Cursor | null) ?? { unit: 0, window: 0 };

    if (source !== "plausible") {
        try {
            if (!record.credential) throw new ImportFailure("importSignedOut");
            const credential = JSON.parse(openSecret(record.credential.sealed)) as Credential;
            let lastDay = record.lastDay;
            if (record.status === "queued" || !lastDay) {
                const own = await firstOwnDay(record.projectId);
                const yesterday = new Date(utcDay(now()).getTime() - DAY_MS);
                lastDay = own
                    ? new Date(Math.min(yesterday.getTime(), own.getTime() - DAY_MS))
                    : yesterday;
            }
            const firstDay = record.firstDay ?? DEFAULT_FIRST_DAY[source];
            await alive(importId, now, {
                status: "running",
                startedAt: record.startedAt ?? now(),
                firstDay,
                lastDay,
            });
            log.info({ importId, source }, "import started");

            const windows = firstDay <= lastDay ? monthWindows(firstDay, lastDay) : [];
            if (credential.kind === "google")
                await walkGa4(importId, record, credential.tokens, windows, cursor, deps, now);
            else await walkFathom(importId, record, credential.token, windows, cursor, deps, now);
        } catch (error) {
            if (
                error instanceof Gone ||
                !(await prisma.historyImport.count({ where: { id: importId } }))
            )
                return;
            if (error instanceof Pause) {
                await pause(importId, cursor, error.key, deps, now);
                return;
            }
            const failure = failureOf(error);
            if (failure.key === "importFailed")
                log.error({ err: error, importId }, "import failed");
            await fail(importId, failure.key, deps);
            return;
        }
    }
    await finish(importId, deps);
}

// Leaves the import running at its cursor, for the hourly tick to resume, or
// fails it after MAX_PAUSES. The rows already written stay.
async function pause(
    importId: string,
    cursor: Cursor,
    key: ImportErrorKey,
    deps: JobDeps,
    now: () => Date,
): Promise<void> {
    const record = await prisma.historyImport.findUnique({
        where: { id: importId },
        select: { cursor: true },
    });
    const saved = (record?.cursor as Cursor | null) ?? cursor;
    const pauses = (saved.pauses ?? 0) + 1;
    if (pauses > MAX_PAUSES) {
        await fail(importId, key, deps);
        return;
    }
    await prisma.historyImport.updateMany({
        where: { id: importId },
        data: { cursor: { ...saved, pauses }, heartbeatAt: now() },
    });
    (deps.log ?? QUIET).info({ importId, pauses, error: key }, "import paused");
}

// Marks the import alive (and anything else given), or stops the job when it
// was deleted or is no longer running.
async function alive(
    importId: string,
    now: () => Date,
    data: Record<string, unknown> = {},
): Promise<void> {
    const updated = await prisma.historyImport.updateMany({
        where: { id: importId, status: { in: ["queued", "running"] } },
        data: { ...data, heartbeatAt: now() },
    });
    if (updated.count === 0) throw new Gone();
}

// Calls `request`, waiting whenever the source asks to slow down (at most
// MAX_WAITS times in a window) and retrying a server or network error; when
// neither clears, the import pauses.
async function patiently<T>(
    request: () => Promise<T>,
    waits: { left: number },
    deps: JobDeps,
): Promise<T> {
    const sleep = deps.sleep ?? ((ms: number) => new Promise((resolve) => setTimeout(resolve, ms)));
    let retries = 0;
    for (;;) {
        try {
            return await request();
        } catch (error) {
            if (isQuota(error)) {
                if (waits.left <= 0) throw new Pause("importQuota");
                waits.left -= 1;
                await sleep(error.retryAfterMs ?? 60_000);
                continue;
            }
            if (isTransient(error)) {
                if (retries >= RETRY_WAITS_MS.length) throw new Pause("importFailed");
                await sleep(RETRY_WAITS_MS[retries]!);
                retries += 1;
                continue;
            }
            throw error;
        }
    }
}

async function saveWindow(
    importId: string,
    projectId: string,
    window: { from: Date; to: Date },
    targets: Targets,
    rows: { days: DayRow[]; events: EventRow[] },
    next: Cursor,
    progress: number,
    now: () => Date,
    extra: Record<string, unknown> = {},
): Promise<void> {
    await alive(importId, now);
    // Whatever an interrupted run left for this window goes first, "(other)"
    // included, so writing it again counts it once.
    await clearWindow(importId, window.from, window.to, targets.dimensions, targets.events);
    await writeRows(importId, projectId, rows.days, rows.events);
    await foldDays(importId, window.from, window.to);
    await alive(importId, now, { cursor: next, progress, ...extra });
}

function eventSum(events: Map<string, EventRow>, event: EventRow) {
    const key = `${event.day.getTime()}|${event.name}`;
    const held = events.get(key);
    if (held) {
        held.count += event.count;
        held.visitors = (held.visitors ?? 0) + (event.visitors ?? 0);
    } else events.set(key, { ...event });
}

async function walkGa4(
    importId: string,
    record: { projectId: string; externalId: string | null; hostname: string | null },
    initial: GoogleTokens,
    windows: { from: Date; to: Date }[],
    cursor: Cursor,
    deps: JobDeps,
    now: () => Date,
): Promise<void> {
    let tokens = initial;
    const steps = GA4_UNITS.length * windows.length;
    for (let unit = cursor.unit; unit < GA4_UNITS.length; unit++) {
        for (
            let index = unit === cursor.unit ? cursor.window : 0;
            index < windows.length;
            index++
        ) {
            const window = windows[index]!;
            const waits = { left: MAX_WAITS };
            // One sum for the whole window: a value can come back on two pages.
            const days = new DaySums();
            const events = new Map<string, EventRow>();
            let withheld = false;
            for (let offset: number | null = 0; offset !== null;) {
                tokens = await patiently(() => freshTokens(tokens, deps.fetch), waits, deps);
                const page = await patiently(
                    () =>
                        fetchUnit(
                            tokens,
                            {
                                propertyId: record.externalId ?? "",
                                hostname: record.hostname,
                                unit: GA4_UNITS[unit]!,
                                from: window.from,
                                to: window.to,
                                offset: offset!,
                            },
                            deps.fetch,
                        ),
                    waits,
                    deps,
                );
                for (const day of page.days) days.add(day);
                for (const event of page.events) eventSum(events, event);
                withheld ||= page.withheld;
                offset = page.nextOffset;
            }
            const next =
                index + 1 < windows.length
                    ? { unit, window: index + 1 }
                    : { unit: unit + 1, window: 0 };
            const done = unit * windows.length + index + 1;
            await saveWindow(
                importId,
                record.projectId,
                window,
                unitTargets(GA4_UNITS[unit]!.dimension),
                { days: days.all(), events: [...events.values()] },
                next,
                Math.floor((done / steps) * 99),
                now,
                withheld ? { withheld: true } : {},
            );
        }
    }
}

async function walkFathom(
    importId: string,
    record: { projectId: string; externalId: string | null },
    token: string,
    windows: { from: Date; to: Date }[],
    cursor: Cursor,
    deps: JobDeps,
    now: () => Date,
): Promise<void> {
    const siteId = record.externalId ?? "";
    // The page view units, then one more for the site's events.
    const units = FATHOM_UNITS.length + 1;
    const steps = units * windows.length;
    let names: string[] | null = null;
    for (let unit = cursor.unit; unit < units; unit++) {
        for (
            let index = unit === cursor.unit ? cursor.window : 0;
            index < windows.length;
            index++
        ) {
            const window = windows[index]!;
            const waits = { left: MAX_WAITS };
            const days = new DaySums();
            const events = new Map<string, EventRow>();
            let truncated = false;
            if (unit < FATHOM_UNITS.length) {
                const read = await fathomDays(
                    token,
                    siteId,
                    unit,
                    window.from,
                    window.to,
                    waits,
                    deps,
                );
                for (const day of read.days) days.add(day);
                for (const event of read.events) eventSum(events, event);
                truncated = read.truncated;
            } else {
                names ??= await patiently(
                    () => listFathomEvents(token, siteId, deps.fetch),
                    waits,
                    deps,
                );
                for (const name of names) {
                    for (const event of await patiently(
                        () =>
                            fetchFathomEvent(
                                token,
                                { siteId, name, from: window.from, to: window.to },
                                deps.fetch,
                            ),
                        waits,
                        deps,
                    )) {
                        eventSum(events, event);
                    }
                }
            }
            const next =
                index + 1 < windows.length
                    ? { unit, window: index + 1 }
                    : { unit: unit + 1, window: 0 };
            const done = unit * windows.length + index + 1;
            const targets = fathomTargets(
                unit < FATHOM_UNITS.length ? FATHOM_UNITS[unit]!.dimension : "events",
            );
            await saveWindow(
                importId,
                record.projectId,
                window,
                targets,
                { days: days.all(), events: [...events.values()] },
                next,
                Math.floor((done / steps) * 99),
                now,
                truncated ? { truncated: true } : {},
            );
        }
    }
}

// Fathom answers at most 1,000 rows: a full answer is asked again in halves,
// down to one day, which then keeps its 1,000 rows and is marked as cut.
async function fathomDays(
    token: string,
    siteId: string,
    unit: number,
    from: Date,
    to: Date,
    waits: { left: number },
    deps: JobDeps,
): Promise<{ days: DayRow[]; events: EventRow[]; truncated: boolean }> {
    const result = await patiently(
        () => fetchFathomUnit(token, { siteId, unit: FATHOM_UNITS[unit]!, from, to }, deps.fetch),
        waits,
        deps,
    );
    if (!result.tooMany) return { days: result.days, events: result.events, truncated: false };
    if (from.getTime() >= to.getTime())
        return { days: result.days, events: result.events, truncated: true };
    const middle = new Date(
        from.getTime() + Math.floor((to.getTime() - from.getTime()) / DAY_MS / 2) * DAY_MS,
    );
    const first = await fathomDays(token, siteId, unit, from, middle, waits, deps);
    const second = await fathomDays(
        token,
        siteId,
        unit,
        new Date(middle.getTime() + DAY_MS),
        to,
        waits,
        deps,
    );
    return {
        days: [...first.days, ...second.days],
        events: [...first.events, ...second.events],
        truncated: first.truncated || second.truncated,
    };
}

// Ends Google's grant for an import, before its sealed tokens are deleted.
async function revokeAccess(importId: string, deps: JobDeps): Promise<void> {
    const held = await prisma.importCredential.findUnique({ where: { importId } });
    if (!held) return;
    try {
        const credential = JSON.parse(openSecret(held.sealed)) as Credential;
        if (credential.kind === "google") await revokeGoogle(credential.tokens, deps.fetch);
    } catch {
        // An unreadable credential is deleted all the same.
    }
}

async function admins(projectId: string) {
    const project = await prisma.project.findUnique({
        where: { id: projectId },
        select: {
            name: true,
            account: {
                select: {
                    memberships: {
                        where: { role: "admin" },
                        select: { user: { select: { email: true, locale: true } } },
                    },
                },
            },
        },
    });
    return project
        ? { name: project.name, admins: project.account.memberships.map((member) => member.user) }
        : null;
}

async function finish(importId: string, deps: JobDeps): Promise<void> {
    const log = deps.log ?? QUIET;
    // The days the import actually brought, not the ones it asked for. One
    // that brought nothing is no history: it fails, and says so.
    const measured = await measuredDays(importId);
    if (!measured) {
        if (
            await prisma.historyImport.count({
                where: { id: importId, status: { in: ["queued", "running"] } },
            })
        )
            await fail(importId, "importNoDays", deps);
        return;
    }
    const updated = await prisma.historyImport.updateMany({
        where: { id: importId, status: { in: ["queued", "running"] } },
        data: {
            status: "done",
            progress: 100,
            finishedAt: new Date(),
            cursor: Prisma.DbNull,
            firstDay: measured.first,
            lastDay: measured.last,
        },
    });
    if (updated.count === 0) return;
    await revokeAccess(importId, deps);
    await prisma.importCredential.deleteMany({ where: { importId } });
    const record = await prisma.historyImport.findUnique({ where: { id: importId } });
    if (!record) return;
    log.info({ importId, source: record.source }, "import done");
    const project = await admins(record.projectId);
    if (!project || !record.firstDay || !record.lastDay) return;
    const link = `${deps.appUrl}/projects/${record.projectId}/import`;
    for (const admin of project.admins) {
        const mail = importDoneMail({
            locale: localeOr(admin.locale),
            to: admin.email,
            projectName: project.name,
            source: record.source as ImportSource,
            from: record.firstDay,
            until: record.lastDay,
            link,
            withheld: record.withheld,
        });
        // A mail that cannot go never undoes the import it reports.
        await sendQuietly(deps.sendMail, mail, log);
    }
}

async function fail(importId: string, error: ImportErrorKey, deps: JobDeps): Promise<void> {
    const log = deps.log ?? QUIET;
    await revokeAccess(importId, deps);
    await prisma.$transaction([
        prisma.importedDay.deleteMany({ where: { importId } }),
        prisma.importedEvent.deleteMany({ where: { importId } }),
        prisma.importCredential.deleteMany({ where: { importId } }),
    ]);
    const updated = await prisma.historyImport.updateMany({
        where: { id: importId },
        data: { status: "failed", error, finishedAt: new Date(), cursor: Prisma.DbNull },
    });
    if (updated.count === 0) return;
    const record = await prisma.historyImport.findUnique({ where: { id: importId } });
    if (!record) return;
    log.info({ importId, source: record.source, error }, "import failed");
    const project = await admins(record.projectId);
    if (!project) return;
    const link = `${deps.appUrl}/projects/${record.projectId}/import`;
    for (const admin of project.admins) {
        const mail = importFailedMail({
            locale: localeOr(admin.locale),
            to: admin.email,
            projectName: project.name,
            source: record.source as ImportSource,
            error,
            link,
        });
        await sendQuietly(deps.sendMail, mail, log);
    }
}

/**
 * Starts queued imports and resumes those whose job stopped (a restart, or a
 * pause): a GA4 or Fathom import from its cursor, while an upload, whose file
 * is gone with the process, fails. Sign-ins left unfinished for an hour are
 * dropped.
 */
export async function resumeImports(deps: JobDeps): Promise<void> {
    const now = (deps.now ?? (() => new Date()))();
    await prisma.historyImport.deleteMany({
        where: { status: "connecting", createdAt: { lt: new Date(now.getTime() - CONNECTING_MS) } },
    });
    const stale = new Date(now.getTime() - STALE_MS);
    const waiting = await prisma.historyImport.findMany({
        where: {
            OR: [
                { status: "queued" },
                { status: "running", OR: [{ heartbeatAt: null }, { heartbeatAt: { lt: stale } }] },
            ],
        },
        select: { id: true, source: true, status: true },
        orderBy: { createdAt: "asc" },
    });
    const jobs = waiting
        .filter((each) => !running.has(each.id))
        .map((each) =>
            each.source === "plausible" && each.status === "running"
                ? fail(each.id, "importInterrupted", deps)
                : runImport(each.id, deps),
        );
    await Promise.all(jobs);
}
