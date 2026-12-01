import type { Cell } from "../lib/csv.ts";
import { csvResponse, scopeComments } from "../lib/report-csv.server.ts";
import { loader as page } from "./events.tsx";

// The Events table as a CSV: every event name.
export async function loader(args: { request: Request; params: { projectId?: string } }) {
    const { context, scope, events } = await page(args);
    const rows: Cell[][] = events.rows.map((row) => [row.name, row.count, row.previous]);
    if (events.rest.rows > 0) rows.push([`And ${events.rest.rows} more`, events.rest.count, null]);
    return csvResponse({
        context,
        report: "events",
        scope: events.scope,
        comments: scopeComments(
            context,
            "Events",
            { ...events.scope, filters: scope.filters },
            events.eventsFrom
                ? [
                      `Counted from ${events.eventsFrom}: under a filter, events are kept for 90 days.`,
                  ]
                : [],
        ),
        header: ["event", "count", "previous"],
        rows,
    });
}
