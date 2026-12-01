import { readFileSync } from "node:fs";
import { join } from "node:path";

// The two referrer datasets the collector reads: Matomo's referrer-spam
// blocklist, and a hostname-to-source mapping. Fetch them with
// `pnpm --filter api referrers` (scripts/fetch-referrers.mjs); the Docker
// build does that for itself, exactly as it does for the country database.
//
// Not committed, for the reason the country database is not: they are
// third-party lists republished on somebody else's schedule, and a periodic
// data commit is noise in every diff and clone forever.
const DEFAULT_DIR = process.env.REFERRER_DATA_DIR ?? join(import.meta.dirname, "..", "..", "data");

export type SourceEntry = { name: string; channel: string };
export type Datasets = { spam: Set<string>; sources: Map<string, SourceEntry> };

function readJson<T>(path: string, valid: (value: unknown) => value is T, fallback: T): T {
    try {
        const parsed: unknown = JSON.parse(readFileSync(path, "utf8"));
        // Shape-checked as well as parsed. An upstream that changes its format
        // should degrade the report, not throw out of the collector's startup.
        return valid(parsed) ? parsed : fallback;
    } catch {
        // Absent, unreadable, or half-written by an interrupted fetch.
        return fallback;
    }
}

function isStringArray(value: unknown): value is string[] {
    return Array.isArray(value) && value.every((entry) => typeof entry === "string");
}

function isSourceMap(value: unknown): value is Record<string, SourceEntry> {
    if (typeof value !== "object" || value === null || Array.isArray(value)) return false;
    return Object.values(value).every(
        (entry) =>
            typeof entry === "object" &&
            entry !== null &&
            typeof (entry as SourceEntry).name === "string" &&
            typeof (entry as SourceEntry).channel === "string",
    );
}

/**
 * Reads both datasets from `dir`.
 *
 * Missing or unusable files yield empty datasets rather than an error: a
 * checkout that has never run the fetch script is a working checkout. Sources
 * are then reported as raw hostnames and referrer spam is not filtered, which
 * is a degraded report — but refusing events over a presentation dataset would
 * trade the whole product for one column, which is the same ruling geo.ts
 * makes about a missing country database.
 */
export function loadDatasets(dir: string = DEFAULT_DIR): Datasets {
    const spam = readJson(join(dir, "referrer-spam.json"), isStringArray, []);
    const sources = readJson(join(dir, "referrer-sources.json"), isSourceMap, {});

    if (spam.length === 0 && Object.keys(sources).length === 0) {
        console.warn(
            `[referrers] No referrer datasets in ${dir}, so sources will be reported as raw ` +
                `hostnames and referrer spam will not be filtered. Fetch them with: ` +
                `pnpm --filter api referrers`,
        );
    }

    return { spam: new Set(spam), sources: new Map(Object.entries(sources)) };
}

let shared: Datasets | undefined;

/**
 * The process-wide datasets, built on first use so that importing this module —
 * which the tests do — never reads them from disk on its own.
 */
export function sharedDatasets(): Datasets {
    shared ??= loadDatasets();
    return shared;
}
