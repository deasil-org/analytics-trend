import {
    breakdownTable,
    csvResponse,
    goalComments,
    scopeComments,
} from "../lib/report-csv.server.ts";
import { loader as page } from "./versions.tsx";

// The Versions table as a CSV: users per version.
export async function loader(args: { request: Request; params: { projectId?: string } }) {
    const { context, scope, breakdown, goals, goal } = await page(args);
    const table = breakdownTable(breakdown, { names: ["version"], nameCells: (value) => [value] });
    return csvResponse({
        context,
        report: "versions",
        scope: breakdown.scope,
        comments: scopeComments(
            context,
            "Versions",
            { ...breakdown.scope, filters: scope.filters },
            goalComments(goals, goal, breakdown.goalFrom),
        ),
        ...table,
    });
}
