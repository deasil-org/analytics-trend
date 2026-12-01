import { csvResponse, revenueCellOf, scopeComments } from "../lib/report-csv.server.ts";
import { loader as page } from "./goals.tsx";

// The Goals table as a CSV. A goal still being counted
// has no rate yet, and the comments say which.
export async function loader(args: { request: Request; params: { projectId?: string } }) {
    const { context, scope, report } = await page(args);
    const filling = report.goals.filter((goal) => goal.filling).map((goal) => goal.name);
    // Revenue and its currency once any goal has revenue.
    const revenue = report.goals.some((goal) => goal.currency);
    return csvResponse({
        context,
        report: "goals",
        scope: report.scope,
        comments: scopeComments(context, "Goals", { ...report.scope, filters: scope.filters }, [
            ...(filling.length > 0
                ? [`Still being counted from the last 90 days: ${filling.join(", ")}.`]
                : []),
            ...(report.goalFrom
                ? [
                      `Conversions count from ${report.goalFrom}: under a filter, events are kept for 90 days.`,
                  ]
                : []),
        ]),
        header: [
            "goal",
            "conversions",
            "completions",
            "conversion_rate",
            "previous_conversions",
            ...(revenue ? ["revenue", "currency"] : []),
        ],
        rows: report.goals.map((goal) => [
            goal.name,
            goal.conversions,
            goal.completions,
            goal.filling ? null : goal.conversionRate,
            goal.previousConversions,
            ...(revenue
                ? goal.currency
                    ? [revenueCellOf(goal.revenue ?? null), goal.currency]
                    : [null, null]
                : []),
        ]),
    });
}
