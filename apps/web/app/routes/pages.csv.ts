import type { Cell } from "../lib/csv.ts";
import {
    breakdownTable,
    csvResponse,
    goalComments,
    scopeComments,
} from "../lib/report-csv.server.ts";
import { loader as page } from "./pages.tsx";

// The Pages tables as CSV: top pages, or entry pages.
export async function loader(args: { request: Request; params: { projectId?: string } }) {
    const data = await page(args);
    const { context, scope } = data;

    if (data.view === "entry") {
        const { breakdown } = data;
        return csvResponse({
            context,
            report: "pages",
            tab: "entry",
            scope: breakdown.scope,
            comments: scopeComments(
                context,
                "Pages, entry pages",
                { ...breakdown.scope, filters: scope.filters },
                goalComments(data.goals ?? [], data.goal, breakdown.goalFrom),
            ),
            ...breakdownTable(breakdown, {
                names: ["entry_page"],
                nameCells: (value) => [value],
                newVisitors: true,
            }),
        });
    }

    const { pages } = data;
    const rows: Cell[][] = pages.rows.map((row) => [
        row.path,
        row.views,
        row.previousViews,
        row.visitors,
    ]);
    if (pages.rest.rows > 0)
        rows.push([`And ${pages.rest.rows} more`, pages.rest.views, null, null]);
    return csvResponse({
        context,
        report: "pages",
        tab: "top",
        scope: pages.scope,
        comments: scopeComments(
            context,
            "Pages, top pages",
            { ...pages.scope, filters: scope.filters },
            [
                ...(pages.viewsFrom
                    ? [
                          `Counted from ${pages.viewsFrom}: under a filter, page views are kept for 90 days.`,
                      ]
                    : []),
                ...(pages.visitorsFrom
                    ? [
                          `Visitors are counted from ${pages.visitorsFrom}: who saw which page is kept for 90 days.`,
                      ]
                    : []),
            ],
        ),
        header: ["page", "views", "previous_views", "visitors"],
        rows,
    });
}
