import { parse } from "csv-parse/sync";
import { unzipSync } from "fflate";
import type { ImportDimension } from "./spans.ts";
import { DaySums, type DayRow, type EventRow } from "./store.ts";
import { browserLabel, deviceLabel, osLabel, pathLabel, sourceLabels } from "./labels.ts";

// Plausible's CSV export (Plausible's "CSV import" docs, checked
// 8 November 2026): a zip of {table}_{YYYYMMDD}_{YYYYMMDD}.csv files, one row
// per day and value. Read into daily totals in AnalyticsTrend's own labels.
// Exit pages, cities and versions are not kept; regions neither, since
// Plausible gives ISO codes and only listed region names are stored.

export const PLAUSIBLE_MAX_UPLOAD = 50 * 1024 * 1024;
// Parsed in the API process, beside the collector: kept well under what its
// memory can hold once the CSV rows are objects.
export const PLAUSIBLE_MAX_UNZIPPED = 150 * 1024 * 1024;

export type PlausibleError = "importNotPlausible" | "importTooLarge" | "importUnreadable";
export type ParsedImport =
    | {
          ok: true;
          days: DayRow[];
          events: EventRow[];
          firstDay: Date;
          lastDay: Date;
          hostnames: string[];
      }
    | { ok: false; error: PlausibleError };

const TABLES = [
    "imported_visitors",
    "imported_sources",
    "imported_pages",
    "imported_entry_pages",
    "imported_custom_events",
    "imported_locations",
    "imported_devices",
    "imported_browsers",
    "imported_operating_systems",
] as const;
type Table = (typeof TABLES)[number];

const FILE = /(?:^|\/)(imported_[a-z_]+?)_\d{8}_\d{8}\.csv$/;
const DAY = /^\d{4}-\d{2}-\d{2}$/;

class Unreadable extends Error {}

function tableOf(name: string): Table | null {
    const table = FILE.exec(name)?.[1];
    return (TABLES as readonly string[]).includes(table ?? "") ? (table as Table) : null;
}

const num = (value: string | undefined) => {
    const parsed = Number(value ?? 0);
    return Number.isFinite(parsed) ? parsed : 0;
};

function dayOf(value: string | undefined): Date {
    if (!value || !DAY.test(value)) throw new Unreadable();
    return new Date(`${value}T00:00:00.000Z`);
}

/** Reads a Plausible export zip, or says why it cannot. */
export function parsePlausible(
    zip: Uint8Array,
    limits: { maxUnzipped?: number } = {},
): ParsedImport {
    let budget = limits.maxUnzipped ?? PLAUSIBLE_MAX_UNZIPPED;
    let tooLarge = false;
    let files: Record<string, Uint8Array>;
    try {
        files = unzipSync(zip, {
            // Checked against each file's declared size before it is inflated, so a
            // small upload that would unzip to gigabytes is refused unread.
            filter(file) {
                if (tooLarge || !tableOf(file.name)) return false;
                budget -= file.originalSize;
                if (budget < 0) tooLarge = true;
                return !tooLarge;
            },
        });
    } catch {
        return { ok: false, error: "importUnreadable" };
    }
    if (tooLarge) return { ok: false, error: "importTooLarge" };

    const byTable = new Map<Table, Record<string, string>[]>();
    try {
        for (const [name, bytes] of Object.entries(files)) {
            const table = tableOf(name)!;
            const records = parse(Buffer.from(bytes), {
                columns: true,
                skip_empty_lines: true,
                bom: true,
            }) as Record<string, string>[];
            byTable.set(table, [...(byTable.get(table) ?? []), ...records]);
        }
    } catch {
        return { ok: false, error: "importUnreadable" };
    }
    if (!byTable.has("imported_visitors")) return { ok: false, error: "importNotPlausible" };

    try {
        return read(byTable);
    } catch (error) {
        if (error instanceof Unreadable) return { ok: false, error: "importUnreadable" };
        throw error;
    }
}

function read(byTable: Map<Table, Record<string, string>[]>): ParsedImport {
    const sums = new DaySums();
    const events: EventRow[] = [];
    const hostnames = new Set<string>();
    let first = Infinity;
    let last = -Infinity;
    const rows = (table: Table) => byTable.get(table) ?? [];
    const visitFigures = (row: Record<string, string>) => ({
        visitors: num(row.visitors),
        visits: num(row.visits),
        bounces: num(row.bounces),
        seconds: num(row.visit_duration),
    });

    for (const row of rows("imported_visitors")) {
        const day = dayOf(row.date);
        first = Math.min(first, day.getTime());
        last = Math.max(last, day.getTime());
        sums.add({
            day,
            dimension: "total",
            value: "",
            views: num(row.pageviews),
            ...visitFigures(row),
        });
        events.push({
            day,
            name: "page_view",
            count: num(row.pageviews),
            visitors: num(row.visitors),
        });
    }

    for (const row of rows("imported_sources")) {
        const day = dayOf(row.date);
        const labels = sourceLabels({
            name: row.source === "Direct / None" ? null : row.source,
            referrer: row.referrer,
            utmSource: row.utm_source,
            utmMedium: row.utm_medium,
            utmCampaign: row.utm_campaign,
            utmContent: row.utm_content,
            utmTerm: row.utm_term,
        });
        const figures = visitFigures(row);
        const dimensions: [ImportDimension, string | null][] = [
            ["channel", labels.channel],
            ["source", labels.source],
            ["medium", labels.medium],
            ["campaign", labels.campaign],
            ["content", labels.content],
            ["term", labels.term],
            ["referrer", labels.referrer],
        ];
        for (const [dimension, value] of dimensions) {
            if (value) sums.add({ day, dimension, value, ...figures });
        }
    }

    for (const row of rows("imported_pages")) {
        if (row.hostname) hostnames.add(row.hostname.toLowerCase());
        sums.add({
            day: dayOf(row.date),
            dimension: "path",
            value: pathLabel(row.page ?? ""),
            visitors: num(row.visitors),
            views: num(row.pageviews),
        });
    }

    for (const row of rows("imported_entry_pages")) {
        sums.add({
            day: dayOf(row.date),
            dimension: "entry",
            value: pathLabel(row.entry_page ?? ""),
            visitors: num(row.visitors),
            visits: num(row.entrances),
            bounces: num(row.bounces),
            seconds: num(row.visit_duration),
        });
    }

    for (const row of rows("imported_custom_events")) {
        const name = row.name?.trim();
        if (name)
            events.push({
                day: dayOf(row.date),
                name,
                count: num(row.events),
                visitors: num(row.visitors),
            });
    }

    for (const row of rows("imported_locations")) {
        const country = row.country?.trim().toUpperCase();
        if (country && /^[A-Z]{2}$/.test(country))
            sums.add({
                day: dayOf(row.date),
                dimension: "country",
                value: country,
                ...visitFigures(row),
            });
    }

    const families: [Table, ImportDimension, string, (raw: string) => string | null][] = [
        ["imported_devices", "device", "device", deviceLabel],
        ["imported_browsers", "browser", "browser", browserLabel],
        ["imported_operating_systems", "os", "operating_system", osLabel],
    ];
    for (const [table, dimension, column, label] of families) {
        for (const row of rows(table)) {
            const value = label(row[column] ?? "");
            if (value) sums.add({ day: dayOf(row.date), dimension, value, ...visitFigures(row) });
        }
    }

    // Events with the same day and name, as page_view from two files, add up.
    const eventSums = new Map<string, EventRow>();
    for (const event of events) {
        const key = `${event.day.getTime()}|${event.name}`;
        const held = eventSums.get(key);
        if (held) {
            held.count += event.count;
            held.visitors = (held.visitors ?? 0) + (event.visitors ?? 0);
        } else eventSums.set(key, { ...event });
    }

    if (!Number.isFinite(first)) throw new Unreadable();
    return {
        ok: true,
        days: sums.all(),
        events: [...eventSums.values()],
        firstDay: new Date(first),
        lastDay: new Date(last),
        hostnames: [...hostnames].sort(),
    };
}
