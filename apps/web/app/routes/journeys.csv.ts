import { csvResponse, scopeComments } from "../lib/report-csv.server.ts";
import { loader as page } from "./journeys.tsx";

// The Journeys report as a CSV: each step number's steps,
// Other and how many ended there, then every move between them. A count
// withheld below 5 visits is left empty, as on the page.
export async function loader(args: { request: Request; params: { projectId?: string } }) {
    const { context, scope, state, report } = await page(args);
    if (!report) throw new Response("Choose a step or a goal", { status: 400 });
    const anchor = state.step ?? (state.goal ? "a goal" : "");
    const title =
        state.mode === "entry" ? "Journeys, from entry" : `Journeys, ${state.mode} ${anchor}`;
    const count = (value: { visits: number | null; withheld: boolean }) =>
        value.withheld ? null : value.visits;

    const rows = report.columns.flatMap((column) => [
        ...column.steps.map((node) => ["step", column.index, node.step, null, null, count(node)]),
        ...(column.other.visits || column.other.withheld
            ? [["step", column.index, "(other)", null, null, count(column.other)]]
            : []),
        ...(column.ended.visits || column.ended.withheld
            ? [["ended", column.index, null, null, null, count(column.ended)]]
            : []),
    ]);
    for (const move of report.moves) {
        rows.push([
            "move",
            move.from.column,
            move.from.step ?? "(other)",
            move.to.column,
            move.to.step ?? "(other)",
            move.visits,
        ]);
    }
    return csvResponse({
        context,
        report: "journeys",
        tab: state.mode,
        scope: report.scope,
        comments: scopeComments(context, title, { ...report.scope, filters: scope.filters }),
        header: ["kind", "step_number", "step", "to_step_number", "to_step", "visits"],
        rows,
    });
}
