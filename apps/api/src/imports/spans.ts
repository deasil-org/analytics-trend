import { prisma } from "../db.ts";
import type { Days } from "../analytics/scope.ts";

// Which days of a range a project's imported history covers.
// Only finished imports, and only before the project's own first day. That
// boundary is read here, every time, rather than fixed when the import ran:
// the collector accepts events up to a week late, and a late one dated on an
// imported day must make that day the project's own, never both.

export type ImportSource = "ga4" | "plausible" | "fathom";
export const IMPORT_SOURCES: readonly ImportSource[] = ["ga4", "plausible", "fathom"];

export type ImportDimension =
    | "total"
    | "path"
    | "entry"
    | "channel"
    | "source"
    | "medium"
    | "campaign"
    | "content"
    | "term"
    | "referrer"
    | "country"
    | "region"
    | "browser"
    | "os"
    | "device"
    | "language";

export type ImportedSpan = { importId: string; source: ImportSource; from: Date; to: Date };

const DAY_MS = 86_400_000;

/** The project's earliest visitor-day, or null before its first event. */
export async function firstOwnDay(projectId: string): Promise<Date | null> {
    const first = await prisma.userDay.findFirst({
        where: { projectId },
        orderBy: { day: "asc" },
        select: { day: true },
    });
    return first?.day ?? null;
}

/** The imported days within `days`, one span per finished import, earliest first. */
export async function importedSpans(projectId: string, days: Days): Promise<ImportedSpan[]> {
    const imports = await prisma.historyImport.findMany({
        where: {
            projectId,
            status: "done",
            firstDay: { lte: days.to },
            lastDay: { gte: days.from },
        },
        select: { id: true, source: true, firstDay: true, lastDay: true },
        orderBy: { firstDay: "asc" },
    });
    if (imports.length === 0) return [];

    const own = await firstOwnDay(projectId);
    const ownLimit = own ? new Date(own.getTime() - DAY_MS) : null;
    const spans: ImportedSpan[] = [];
    for (const row of imports) {
        if (!row.firstDay || !row.lastDay) continue;
        const from = new Date(Math.max(row.firstDay.getTime(), days.from.getTime()));
        let to = Math.min(row.lastDay.getTime(), days.to.getTime());
        if (ownLimit) to = Math.min(to, ownLimit.getTime());
        if (to < from.getTime()) continue;
        spans.push({
            importId: row.id,
            source: row.source as ImportSource,
            from,
            to: new Date(to),
        });
    }
    return spans;
}
