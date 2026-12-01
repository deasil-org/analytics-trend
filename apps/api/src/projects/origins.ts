import {
    entryForKey,
    isAllowed,
    MAX_ALLOWED_ORIGINS,
    parseEntry,
    PER_INSTALL,
} from "../collect/origin.ts";
import { prisma } from "../db.ts";
import type { Refused } from "../i18n/locale.ts";

// Reading and setting who may send a project events, and the warning that
// suggests a list.

const WEEK_MS = 7 * 86_400_000;
const LOCAL = new Set(["localhost", "127.0.0.1", "[::1]"]);
const NOT_A_PLACE = new Set(["(none)", "(other)", ...PER_INSTALL]);

type Listing = { kind: string; allowedOrigins: string[]; allowAnyFirefoxSafari: boolean };

export type Warning =
    | { kind: "unlisted"; origins: string[] }
    | { kind: "refused"; origins: string[]; refused: number }
    | null;

export function originWarning(
    project: Listing,
    seen: { origin: string; accepted: number; refused: number; lastSeenAt: Date }[],
    now: Date,
): Warning {
    // An app has no list to fix, so where its events come from is no warning.
    if (project.kind === "app") return null;
    const recent = seen.filter((row) => now.getTime() - row.lastSeenAt.getTime() <= WEEK_MS);

    // No list: more than one real place sending events is worth a look.
    // Testing on localhost is not a second place, and neither is a browser
    // whose extension address cannot be listed anyway.
    if (project.allowedOrigins.length === 0) {
        const places = recent
            .map((row) => row.origin)
            .filter((origin) => !LOCAL.has(origin) && !NOT_A_PLACE.has(origin))
            .sort();
        return places.length > 1 ? { kind: "unlisted", origins: places } : null;
    }

    // A list: anything it turned away may be a site the customer forgot.
    const refused = recent.filter((row) => row.refused > 0);
    if (refused.length === 0) return null;
    return {
        kind: "refused",
        origins: refused.map((row) => row.origin).sort(),
        refused: refused.reduce((sum, row) => sum + row.refused, 0),
    };
}

export async function readOrigins(projectId: string, now = new Date()) {
    const project = await prisma.project.findUniqueOrThrow({
        where: { id: projectId },
        select: { kind: true, allowedOrigins: true, allowAnyFirefoxSafari: true },
    });
    const rows = await prisma.projectOrigin.findMany({
        where: { projectId },
        orderBy: { lastSeenAt: "desc" },
    });
    return {
        ...project,
        seen: rows.map((row) => ({
            origin: row.origin,
            accepted: row.accepted,
            refused: row.refused,
            firstSeenAt: row.firstSeenAt.toISOString(),
            lastSeenAt: row.lastSeenAt.toISOString(),
            allowed: isAllowed(row.origin, project),
            entry: entryForKey(project.kind, row.origin),
        })),
        warning: originWarning(project, rows, now),
    };
}

type Saved = { ok: true; allowedOrigins: string[] } | ({ ok: false } & Refused);

// Every entry parsed, duplicates dropped, at most 20. The first bad entry is
// named in the error, so a long list is fixed without guessing.
export function parseList(kind: string, raw: unknown): Saved {
    if (!Array.isArray(raw)) return { ok: false, error: "originsList" };
    if (kind === "app" && raw.some((entry) => typeof entry === "string" && entry.trim() !== "")) {
        return { ok: false, error: "appAnyOrigin" };
    }
    const values: string[] = [];
    for (const entry of raw) {
        if (typeof entry !== "string" || entry.trim() === "") continue;
        const parsed = parseEntry(kind, entry);
        if (!parsed.ok) return parsed;
        if (!values.includes(parsed.value)) values.push(parsed.value);
    }
    if (values.length > MAX_ALLOWED_ORIGINS)
        return { ok: false, error: "originsAtMost", params: { max: MAX_ALLOWED_ORIGINS } };
    return { ok: true, allowedOrigins: values };
}

export async function allowOrigin(projectId: string, origin: unknown): Promise<Saved> {
    const project = await prisma.project.findUniqueOrThrow({
        where: { id: projectId },
        select: { kind: true, allowedOrigins: true },
    });
    const entry = typeof origin === "string" ? entryForKey(project.kind, origin) : null;
    if (!entry) return { ok: false, error: "originNotListable" };
    if (project.allowedOrigins.includes(entry))
        return { ok: true, allowedOrigins: project.allowedOrigins };
    if (project.allowedOrigins.length >= MAX_ALLOWED_ORIGINS)
        return { ok: false, error: "originsAtMost", params: { max: MAX_ALLOWED_ORIGINS } };
    const allowedOrigins = [...project.allowedOrigins, entry];
    await prisma.project.update({ where: { id: projectId }, data: { allowedOrigins } });
    return { ok: true, allowedOrigins };
}
