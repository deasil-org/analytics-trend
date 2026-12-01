import type { Cell } from "../lib/csv.ts";
import {
    breakdownTable,
    csvResponse,
    goalComments,
    scopeComments,
} from "../lib/report-csv.server.ts";
import { loader as page } from "./screens.tsx";

// The Screens tables as CSV: screens, or first screens.
export async function loader(args: { request: Request; params: { projectId?: string } }) {
    const data = await page(args);
    const { context, scope } = data;

    if (data.view === "entry") {
        const { breakdown } = data;
        return csvResponse({
            context,
            report: "screens",
            tab: "first",
            scope: breakdown.scope,
            comments: scopeComments(
                context,
                "Screens, first screens",
                { ...breakdown.scope, filters: scope.filters },
                goalComments(data.goals ?? [], data.goal, breakdown.goalFrom),
            ),
            ...breakdownTable(breakdown, {
                names: ["first_screen"],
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
        report: "screens",
        tab: "top",
        scope: pages.scope,
        comments: scopeComments(context, "Screens", { ...pages.scope, filters: scope.filters }, [
            ...(pages.viewsFrom
                ? [
                      `Counted from ${pages.viewsFrom}: under a filter, screen views are kept for 90 days.`,
                  ]
                : []),
            ...(pages.visitorsFrom
                ? [
                      `Users are counted from ${pages.visitorsFrom}: who saw which screen is kept for 90 days.`,
                  ]
                : []),
        ]),
        header: ["screen", "views", "previous_views", "users"],
        rows,
    });
}
