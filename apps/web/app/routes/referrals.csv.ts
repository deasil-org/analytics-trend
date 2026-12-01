import {
    breakdownTable,
    csvResponse,
    goalComments,
    scopeComments,
} from "../lib/report-csv.server.ts";
import { loader as page } from "./referrals.tsx";

// The Referrals tables as CSV: the referring sites, each
// address beside its name, or with ?landing=1 a chosen site's landing pages.
export async function loader(args: { request: Request; params: { projectId?: string } }) {
    const { context, scope, breakdown, landing, goals, goal } = await page(args);
    const wantsLanding = new URL(args.request.url).searchParams.get("landing") === "1";

    if (wantsLanding && landing) {
        return csvResponse({
            context,
            report: "referrals",
            tab: "landing-pages",
            scope: landing.scope,
            comments: scopeComments(context, "Referrals, landing pages", {
                ...landing.scope,
                filters: scope.filters,
            }),
            ...breakdownTable(landing, {
                names: ["entry_page"],
                nameCells: (value) => [value],
                newVisitors: true,
            }),
        });
    }
    return csvResponse({
        context,
        report: "referrals",
        scope: breakdown.scope,
        comments: scopeComments(
            context,
            "Referrals",
            { ...breakdown.scope, filters: scope.filters },
            goalComments(goals, goal, breakdown.goalFrom),
        ),
        ...breakdownTable(breakdown, {
            names: ["address", "name"],
            nameCells: (value, row) => [value, row.name ?? null],
            newVisitors: true,
        }),
    });
}
