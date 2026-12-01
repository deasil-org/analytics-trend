import { csvResponse, scopeComments } from "../lib/report-csv.server.ts";
import { loader as page } from "./retention.tsx";

// The Retention table as a CSV: one row per cohort and
// week, as the API counts them. Retention has no range, so the file is named
// for its cohorts' weeks.
export async function loader(args: { request: Request; params: { projectId?: string } }) {
    const { context, scope, bounds, cohorts } = await page(args);
    const weeks = cohorts.map((cohort) => cohort.cohortWeek).sort();
    const span = { from: weeks[0] ?? bounds.today, to: bounds.today, filters: scope.filters };
    return csvResponse({
        context,
        report: "retention",
        scope: span,
        comments: scopeComments(context, "Retention, by weekly cohort", span),
        header: ["cohort_week", "week_offset", "users"],
        rows: [...cohorts]
            .sort((a, b) => a.cohortWeek.localeCompare(b.cohortWeek) || a.weekOffset - b.weekOffset)
            .map((cohort) => [cohort.cohortWeek, cohort.weekOffset, cohort.users]),
    });
}
