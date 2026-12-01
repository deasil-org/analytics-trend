import {
    csvResponse,
    goalComments,
    revenueCellOf,
    scopeComments,
} from "../lib/report-csv.server.ts";
import { loader as page } from "./sources.tsx";

// The Sources table as a CSV: the open grouping's rows,
// with the goal's columns when one is chosen.
export async function loader(args: { request: Request; params: { projectId?: string } }) {
    const { context, scope, report, goals } = await page(args);
    const goal = Boolean(report.goal);
    const revenue = goal && report.rows.some((row) => row.revenue !== undefined);
    const visits = report.rows.some((row) => row.visits !== undefined);
    return csvResponse({
        context,
        report: "sources",
        tab: report.dimension,
        scope: report.scope,
        comments: scopeComments(
            context,
            `Sources, by ${report.dimension}`,
            { ...report.scope, filters: scope.filters },
            goalComments(goals, report.goal, report.goalFrom),
        ),
        header: [
            report.dimension,
            "visitors",
            "new_visitors",
            "visitor_days",
            ...(goal ? ["conversions", "conversion_rate"] : []),
            ...(revenue ? ["revenue"] : []),
            ...(visits ? ["visits", "bounce_rate", "average_visit_seconds"] : []),
        ],
        rows: report.rows.map((row) => [
            row.value,
            row.visitors,
            row.newVisitors,
            row.visitorDays,
            ...(goal ? [row.conversions, row.conversionRate] : []),
            ...(revenue ? [revenueCellOf(row.revenue ?? null)] : []),
            ...(visits
                ? [
                      row.visits?.visits ?? null,
                      row.visits?.bounceRate ?? null,
                      row.visits?.averageSeconds ?? null,
                  ]
                : []),
        ]),
    });
}
