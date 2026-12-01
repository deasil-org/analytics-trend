import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { prisma } from "../db.ts";
import type { Mail } from "../mail/send.ts";
import { sealSecret } from "../two-factor/crypto.ts";
import { resumeImports, runImport, type JobDeps } from "./job.ts";

// The import job: it walks a source's units over monthly
// windows, writes and folds each window with the cursor after it, resumes
// from that cursor after a restart, waits when the source asks, and ends by
// deleting the credential and telling every Admin.

const ACCOUNT = "vitest-import-job";
const d = (iso: string) => new Date(`${iso}T00:00:00.000Z`);
const NOW = new Date("2024-02-15T12:00:00.000Z");
let accountId = "";
let projectId = "";
const GOOGLE = sealSecret(
    JSON.stringify({
        kind: "google",
        tokens: { access: "at", refresh: "rt", expiresAt: Number.MAX_SAFE_INTEGER },
    }),
);

type Call = { url: string; body: Record<string, unknown> };
function ga4Fetch(handle?: (call: Call, index: number) => Response | undefined): {
    fetch: typeof fetch;
    calls: Call[];
} {
    const calls: Call[] = [];
    const fake = (async (input: string | URL | Request, init?: RequestInit) => {
        const call = {
            url: String(input),
            body: init?.body ? (JSON.parse(String(init.body)) as Record<string, unknown>) : {},
        };
        calls.push(call);
        const handled = handle?.(call, calls.length - 1);
        if (handled) return handled;
        const dimensions =
            (call.body.dimensions as { name: string }[] | undefined)?.map((each) => each.name) ??
            [];
        const range = (call.body.dateRanges as { startDate: string }[])[0]!;
        const rows =
            dimensions.length === 1 && dimensions[0] === "date"
                ? [
                      {
                          dimensionValues: [{ value: range.startDate.replaceAll("-", "") }],
                          metricValues: ["10", "2", "30", "12", "8", "600"].map((value) => ({
                              value,
                          })),
                      },
                  ]
                : [];
        return new Response(JSON.stringify({ rows, rowCount: rows.length }), {
            status: 200,
            headers: { "content-type": "application/json" },
        });
    }) as typeof fetch;
    return { fetch: fake, calls };
}

function deps(fetchImpl: typeof fetch, mails: Mail[], sleeps: number[] = []): JobDeps {
    return {
        fetch: fetchImpl,
        sendMail: async (mail) => {
            mails.push(mail);
            return "logged";
        },
        appUrl: "https://app.test",
        now: () => NOW,
        sleep: async (ms) => {
            sleeps.push(ms);
        },
    };
}

async function anImport(data: Record<string, unknown> = {}, sealed: string | null = GOOGLE) {
    const created = await prisma.historyImport.create({
        data: {
            projectId,
            source: "ga4",
            status: "queued",
            externalId: "11",
            label: "Blog GA4",
            firstDay: d("2023-12-01"),
            ...data,
        },
    });
    if (sealed) await prisma.importCredential.create({ data: { importId: created.id, sealed } });
    return created;
}

const totalDays = (importId: string) =>
    prisma.importedDay.findMany({
        where: { importId, dimension: "total" },
        orderBy: { day: "asc" },
        select: { day: true, visitors: true },
    });

beforeAll(async () => {
    await prisma.account.deleteMany({ where: { name: ACCOUNT } });
    await prisma.user.deleteMany({ where: { email: { endsWith: "@import-job.test" } } });
    accountId = (await prisma.account.create({ data: { name: ACCOUNT } })).id;
    for (const [email, role, locale] of [
        ["ana@import-job.test", "admin", "fr"],
        ["bo@import-job.test", "admin", "en"],
        ["cy@import-job.test", "read", "en"],
    ] as const) {
        const user = await prisma.user.create({ data: { email, passwordHash: "x", locale } });
        await prisma.membership.create({ data: { userId: user.id, accountId, role } });
    }
});

beforeEach(async () => {
    await prisma.project.deleteMany({ where: { accountId } });
    projectId = (
        await prisma.project.create({
            data: { name: "Blog", kind: "web", writeKey: `wk_import_job_${Date.now()}`, accountId },
        })
    ).id;
    await prisma.userDay.create({ data: { projectId, anonymousId: "own", day: d("2024-02-01") } });
});

afterAll(async () => {
    await prisma.account.deleteMany({ where: { name: ACCOUNT } });
    await prisma.user.deleteMany({ where: { email: { endsWith: "@import-job.test" } } });
    await prisma.$disconnect();
});

describe("runImport", () => {
    it("imports every window, ends done without its credential, and tells every Admin", async () => {
        const run = await anImport();
        const mails: Mail[] = [];
        const { fetch } = ga4Fetch();
        await runImport(run.id, deps(fetch, mails));

        const after = await prisma.historyImport.findUniqueOrThrow({ where: { id: run.id } });
        // The days it actually holds (the fake answers on each window's first day).
        expect(after).toMatchObject({
            status: "done",
            progress: 100,
            firstDay: d("2023-12-01"),
            lastDay: d("2024-01-01"),
        });
        expect(after.finishedAt).not.toBeNull();
        expect(await prisma.importCredential.count({ where: { importId: run.id } })).toBe(0);
        expect(await totalDays(run.id)).toEqual([
            { day: d("2023-12-01"), visitors: 10 },
            { day: d("2024-01-01"), visitors: 10 },
        ]);
        expect(mails.map((mail) => [mail.to, mail.locale, mail.kind]).sort()).toEqual([
            ["ana@import-job.test", "fr", "import"],
            ["bo@import-job.test", "en", "import"],
        ]);
        // Imported events never become the project's own counts.
        expect(await prisma.dailyEventCount.count({ where: { projectId } })).toBe(0);
    });

    it("resumes from its cursor, never asking for a finished window again", async () => {
        const run = await anImport({
            status: "running",
            cursor: { unit: 0, window: 1, offset: 0 },
            heartbeatAt: d("2024-02-15"),
        });
        await prisma.importedDay.create({
            data: {
                importId: run.id,
                projectId,
                day: d("2023-12-01"),
                dimension: "total",
                value: "",
                visitors: 10,
            },
        });
        const { fetch, calls } = ga4Fetch();
        await runImport(run.id, deps(fetch, []));
        const firstUnit = calls.filter(
            (call) => (call.body.dimensions as { name: string }[]).length === 1,
        );
        expect(
            firstUnit.map(
                (call) => (call.body.dateRanges as { startDate: string }[])[0]!.startDate,
            ),
        ).toEqual(["2024-01-01"]);
        expect(await totalDays(run.id)).toEqual([
            { day: d("2023-12-01"), visitors: 10 },
            { day: d("2024-01-01"), visitors: 10 },
        ]);
    });

    it("waits when Google asks, then carries on", async () => {
        const run = await anImport();
        const sleeps: number[] = [];
        const { fetch } = ga4Fetch((_, index) =>
            index === 0
                ? new Response("{}", { status: 429, headers: { "retry-after": "7" } })
                : undefined,
        );
        await runImport(run.id, deps(fetch, [], sleeps));
        expect(sleeps).toEqual([7000]);
        expect(
            (await prisma.historyImport.findUniqueOrThrow({ where: { id: run.id } })).status,
        ).toBe("done");
    });

    it("fails when signed out: keeps nothing, deletes the credential and says why", async () => {
        const run = await anImport();
        const mails: Mail[] = [];
        const { fetch } = ga4Fetch((_, index) =>
            index === 3 ? new Response("{}", { status: 401 }) : undefined,
        );
        await runImport(run.id, deps(fetch, mails));
        expect(
            await prisma.historyImport.findUniqueOrThrow({ where: { id: run.id } }),
        ).toMatchObject({ status: "failed", error: "importSignedOut" });
        expect(await prisma.importedDay.count({ where: { importId: run.id } })).toBe(0);
        expect(await prisma.importCredential.count({ where: { importId: run.id } })).toBe(0);
        expect(mails).toHaveLength(2);
        expect(mails[0]!.text).toContain("Google Analytics");
    });

    it("stops quietly when the import is deleted while it runs", async () => {
        const run = await anImport();
        const mails: Mail[] = [];
        let deleting: Promise<void> = Promise.resolve();
        const { fetch } = ga4Fetch((_, index) => {
            // Prisma runs a query only once it is awaited or then-ed.
            if (index === 0)
                deleting = prisma.historyImport
                    .deleteMany({ where: { id: run.id } })
                    .then(() => undefined);
            return undefined;
        });
        await expect(runImport(run.id, deps(fetch, mails))).resolves.toBeUndefined();
        await deleting;
        expect(await prisma.historyImport.count({ where: { id: run.id } })).toBe(0);
        expect(await prisma.importedDay.count({ where: { importId: run.id } })).toBe(0);
        expect(mails).toEqual([]);
    });

    it("finishes a Plausible import whose rows the upload wrote", async () => {
        const run = await anImport(
            { source: "plausible", status: "running", lastDay: d("2024-01-31") },
            null,
        );
        await prisma.importedDay.create({
            data: {
                importId: run.id,
                projectId,
                day: d("2024-01-31"),
                dimension: "total",
                value: "",
                visitors: 10,
            },
        });
        const mails: Mail[] = [];
        await runImport(run.id, deps(ga4Fetch().fetch, mails));
        expect(
            await prisma.historyImport.findUniqueOrThrow({ where: { id: run.id } }),
        ).toMatchObject({ status: "done", progress: 100 });
        expect(mails).toHaveLength(2);
    });

    it("reads a Fathom site: its units and each of its events", async () => {
        const sealed = sealSecret(JSON.stringify({ kind: "fathom", token: "ft" }));
        const run = await anImport(
            { source: "fathom", externalId: "SITE", firstDay: d("2024-01-01") },
            sealed,
        );
        const urls: URL[] = [];
        const fake = (async (input: string | URL | Request) => {
            const url = new URL(String(input));
            urls.push(url);
            const body = url.pathname.endsWith("/events")
                ? { has_more: false, data: [{ id: "E1", name: "Signup" }] }
                : url.searchParams.get("entity") === "event"
                  ? [{ date: "2024-01-05", conversions: 3, unique_conversions: 2 }]
                  : url.searchParams.has("field_grouping")
                    ? []
                    : [
                          {
                              date: "2024-01-05",
                              uniques: 4,
                              pageviews: 6,
                              visits: 5,
                              bounce_rate: 0,
                              avg_duration: 0,
                          },
                      ];
            return new Response(JSON.stringify(body), {
                status: 200,
                headers: { "content-type": "application/json" },
            });
        }) as typeof fetch;
        await runImport(run.id, deps(fake, []));
        expect(
            (await prisma.historyImport.findUniqueOrThrow({ where: { id: run.id } })).status,
        ).toBe("done");
        expect(await totalDays(run.id)).toEqual([{ day: d("2024-01-05"), visitors: 4 }]);
        expect(
            await prisma.importedEvent.findMany({
                where: { importId: run.id },
                select: { name: true, count: true },
                orderBy: { name: "asc" },
            }),
        ).toEqual([
            { name: "Signup", count: 3 },
            { name: "page_view", count: 6 },
        ]);
    });
});

// The final review's findings (fix pass): what a person's import must survive.
describe("runImport, the review's findings", () => {
    const ok = (rows: unknown[], rowCount = rows.length) =>
        new Response(JSON.stringify({ rows, rowCount }), {
            status: 200,
            headers: { "content-type": "application/json" },
        });
    const row = (dimensions: string[], metrics: string[]) => ({
        dimensionValues: dimensions.map((value) => ({ value })),
        metricValues: metrics.map((value) => ({ value })),
    });
    const dims = (call: Call) =>
        (call.body.dimensions as { name: string }[]).map((each) => each.name);

    it("keeps a finished import when an email cannot be sent", async () => {
        const run = await anImport({ firstDay: d("2024-01-01") });
        const failing: JobDeps = {
            ...deps(ga4Fetch().fetch, []),
            sendMail: async () => Promise.reject(new Error("mail provider down")),
        };
        await runImport(run.id, failing);
        expect(
            (await prisma.historyImport.findUniqueOrThrow({ where: { id: run.id } })).status,
        ).toBe("done");
        expect(await totalDays(run.id)).toEqual([{ day: d("2024-01-01"), visitors: 10 }]);
    });

    it("adds up one value that comes back on two result pages", async () => {
        const run = await anImport({ firstDay: d("2024-01-01") });
        const { fetch } = ga4Fetch((call) => {
            if (dims(call).join() !== "date,pagePath") return undefined;
            return ok([row(["20240105", "/a"], ["5", "3"])], 2);
        });
        await runImport(run.id, deps(fetch, []));
        expect(
            (await prisma.historyImport.findUniqueOrThrow({ where: { id: run.id } })).status,
        ).toBe("done");
        const path = await prisma.importedDay.findFirstOrThrow({
            where: { importId: run.id, dimension: "path", value: "/a" },
        });
        expect({ views: path.views, visitors: path.visitors }).toEqual({ views: 10, visitors: 6 });
    });

    it("counts (other) once when a window is fetched again after a restart", async () => {
        const run = await anImport({ firstDay: d("2024-01-01") });
        const many = Array.from({ length: 1001 }, (_, i) =>
            row(["20240105", `/p${i}`], ["1", String(2000 - i)]),
        );
        const { fetch } = ga4Fetch((call) =>
            dims(call).join() === "date,pagePath" ? ok(many) : undefined,
        );
        await runImport(run.id, deps(fetch, []));
        // As if the process stopped after folding the path unit's window but before saving its cursor.
        // A stopped import still holds its credential.
        await prisma.historyImport.update({
            where: { id: run.id },
            data: {
                status: "running",
                cursor: { unit: 1, window: 0 },
                heartbeatAt: d("2024-02-15"),
            },
        });
        await prisma.importCredential.create({ data: { importId: run.id, sealed: GOOGLE } });
        await runImport(run.id, deps(fetch, []));
        const other = await prisma.importedDay.findFirstOrThrow({
            where: { importId: run.id, dimension: "path", value: "(other)" },
        });
        expect(other.visitors).toBe(1000);
    });

    it("stores the days it actually imported, not the first day it asked for", async () => {
        const run = await anImport({ firstDay: null });
        const { fetch } = ga4Fetch((call) => {
            const start = (call.body.dateRanges as { startDate: string }[])[0]!.startDate;
            return start < "2023-12-01" ? ok([]) : undefined;
        });
        await runImport(run.id, deps(fetch, []));
        expect(
            await prisma.historyImport.findUniqueOrThrow({ where: { id: run.id } }),
        ).toMatchObject({
            status: "done",
            firstDay: d("2023-12-01"),
            lastDay: d("2024-01-01"),
        });
    });

    it("retries a server error, then carries on", async () => {
        const run = await anImport({ firstDay: d("2024-01-01") });
        const sleeps: number[] = [];
        const { fetch } = ga4Fetch((_, index) =>
            index === 0 ? new Response("{}", { status: 503 }) : undefined,
        );
        await runImport(run.id, deps(fetch, [], sleeps));
        expect(sleeps.length).toBe(1);
        expect(
            (await prisma.historyImport.findUniqueOrThrow({ where: { id: run.id } })).status,
        ).toBe("done");
    });

    it("pauses on errors that do not clear, keeping what it has, to resume later", async () => {
        const run = await anImport({ firstDay: d("2024-01-01") });
        const mails: Mail[] = [];
        const { fetch } = ga4Fetch((call) =>
            dims(call).join() === "date,landingPage"
                ? new Response("{}", { status: 503 })
                : undefined,
        );
        await runImport(run.id, deps(fetch, mails));
        const after = await prisma.historyImport.findUniqueOrThrow({ where: { id: run.id } });
        expect(after.status).toBe("running");
        expect(after.cursor).toMatchObject({ unit: 2, window: 0 });
        expect(await totalDays(run.id)).toEqual([{ day: d("2024-01-01"), visitors: 10 }]);
        expect(await prisma.importCredential.count({ where: { importId: run.id } })).toBe(1);
        expect(mails).toEqual([]);
    });
});

describe("resumeImports", () => {
    it("starts queued imports, fails an interrupted upload and drops stale sign-ins", async () => {
        const queued = await anImport();
        const upload = await anImport(
            {
                source: "plausible",
                status: "running",
                heartbeatAt: d("2024-02-15"),
                lastDay: d("2024-01-31"),
            },
            null,
        );
        const stale = await anImport({ status: "connecting", createdAt: d("2024-02-15") });
        const fresh = await anImport({
            status: "connecting",
            createdAt: new Date(NOW.getTime() - 10 * 60_000),
        });
        await resumeImports(deps(ga4Fetch().fetch, []));
        expect(
            (await prisma.historyImport.findUniqueOrThrow({ where: { id: queued.id } })).status,
        ).toBe("done");
        expect(
            await prisma.historyImport.findUniqueOrThrow({ where: { id: upload.id } }),
        ).toMatchObject({ status: "failed", error: "importInterrupted" });
        expect(await prisma.historyImport.count({ where: { id: stale.id } })).toBe(0);
        expect(await prisma.historyImport.count({ where: { id: fresh.id } })).toBe(1);
    });
});
