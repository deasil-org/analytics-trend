import type { Breakdown } from "../components/report.tsx";
import { csvDocument, fileSlug, type Cell } from "./csv.ts";
import type { ProjectContext } from "./dashboard.ts";
import type { Goal } from "./goals.ts";
import { filterLabel, type Filter } from "./scope.ts";
import { loadMessages } from "../i18n/messages.server.ts";
import { createTranslator } from "../i18n/react.tsx";

// A CSV's columns and comments stay English, a data format scripts read.
const ENGLISH = createTranslator("en", loadMessages("en", ["dashboard"]), "dashboard");

// A report table as a CSV download. Every resource route
// runs its page's own loader, so the file holds the rows the page has, all of
// them, under the page's columns, with the page's notes as comment lines.

type ApiScope = { from: string; to: string; filters: Filter[] };

/** The comment lines that say what the table is of: project, report, range, filters, goal. */
export function scopeComments(
    context: ProjectContext,
    report: string,
    scope: ApiScope,
    extra: string[] = [],
): string[] {
    return [
        `Project: ${context.project.name}`,
        `Report: ${report}`,
        `Range: ${scope.from} to ${scope.to}, UTC days`,
        ...(scope.filters.length > 0
            ? [
                  `Filters: ${scope.filters.map((filter) => filterLabel(filter, ENGLISH, context.project.kind)).join("; ")}`,
              ]
            : []),
        ...extra,
    ];
}

/** The goal's own comment, when one is chosen. */
export function goalComments(
    goals: Goal[],
    goal: string | null | undefined,
    goalFrom?: string | null,
): string[] {
    const chosen = goal ? goals.find((each) => each.id === goal) : undefined;
    if (!chosen) return [];
    return [
        `Goal: ${chosen.name}`,
        ...(chosen.revenueKey && chosen.revenueCurrency
            ? [
                  `Revenue: the sum of ${chosen.revenueKey}, in ${chosen.revenueCurrency}; under 5 conversions it is withheld.`,
              ]
            : []),
        ...(goalFrom
            ? [`Conversions count from ${goalFrom}: under a filter, events are kept for 90 days.`]
            : []),
    ];
}

// A revenue figure as the page shows it: withheld under 5 conversions, in the
// same words a withheld funnel step is written with.
export const revenueCellOf = (revenue: number | null): Cell =>
    revenue === null ? "fewer than 5" : revenue;

export function csvResponse({
    context,
    report,
    tab,
    scope,
    comments,
    header,
    rows,
}: {
    context: ProjectContext;
    report: string;
    tab?: string;
    scope: ApiScope;
    comments: string[];
    header: string[];
    rows: Cell[][];
}): Response {
    // The demo offers no downloads. Its CSV addresses are answered at the door,
    // before a loader runs (demo-door.server.ts); this is the same answer
    // wherever the app runs without the door.
    if (context.demo) throw new Response("Not found", { status: 404 });
    // The tab can be a name a member typed (a funnel's), so it is slugged too.
    const name = `${fileSlug(context.project.name)}-${report}${tab ? `-${fileSlug(tab)}` : ""}-${scope.from}-to-${scope.to}.csv`;
    return new Response(csvDocument({ comments, header, rows }), {
        headers: {
            "content-type": "text/csv; charset=utf-8",
            "content-disposition": `attachment; filename="${name}"`,
            "cache-control": "no-store",
        },
    });
}

/**
 * A breakdown's rows: its own name columns, then visitors, new visitors or
 * share as the page shows them, the previous period, and the goal's columns
 * when one is chosen, ending with the rows the API folded.
 */
export function breakdownTable(
    breakdown: Breakdown,
    options: {
        names: string[];
        nameCells: (value: string, row: Breakdown["rows"][number]) => Cell[];
        newVisitors?: boolean;
    },
): { header: string[]; rows: Cell[][] } {
    const goal = Boolean(breakdown.goal);
    const revenue = goal && breakdown.rows.some((row) => row.revenue !== undefined);
    const visits = breakdown.rows.some((row) => row.visits !== undefined);
    const header = [
        ...options.names,
        "visitors",
        ...(options.newVisitors ? ["new_visitors"] : ["share"]),
        "previous",
        ...(goal ? ["conversions", "conversion_rate"] : []),
        ...(revenue ? ["revenue"] : []),
        ...(visits ? ["visits", "bounce_rate", "average_visit_seconds"] : []),
    ];
    const rows: Cell[][] = breakdown.rows.map((row) => [
        ...options.nameCells(row.value, row),
        row.visitors,
        options.newVisitors
            ? row.newVisitors
            : breakdown.recorded > 0
              ? row.visitors / breakdown.recorded
              : null,
        row.previous,
        ...(goal ? [row.conversions ?? 0, row.conversionRate ?? null] : []),
        ...(revenue ? [revenueCellOf(row.revenue ?? null)] : []),
        ...(visits
            ? [
                  row.visits?.visits ?? null,
                  row.visits?.bounceRate ?? null,
                  row.visits?.averageSeconds ?? null,
              ]
            : []),
    ]);
    if (breakdown.rest.rows > 0) {
        const blanks = (count: number): Cell[] => Array.from({ length: count }, () => null);
        rows.push([
            `And ${breakdown.rest.rows} more`,
            ...blanks(options.names.length - 1),
            breakdown.rest.visitors,
            ...blanks(header.length - options.names.length - 1),
        ]);
    }
    return { header, rows };
}
