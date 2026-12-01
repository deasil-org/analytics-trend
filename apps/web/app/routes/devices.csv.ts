import {
    breakdownTable,
    csvResponse,
    goalComments,
    scopeComments,
} from "../lib/report-csv.server.ts";
import { loader as page } from "./devices.tsx";

// The Devices table as a CSV: the open tab's rows.
const VIEWS = {
    browser: { column: "browser", words: "browsers" },
    os: { column: "operating_system", words: "operating systems" },
    device: { column: "device_type", words: "device types" },
} as const;

export async function loader(args: { request: Request; params: { projectId?: string } }) {
    const { context, scope, view, breakdown, goals, goal } = await page(args);
    const { column, words } = VIEWS[view];
    const table = breakdownTable(breakdown, { names: [column], nameCells: (value) => [value] });
    return csvResponse({
        context,
        report: "devices",
        tab: view,
        scope: breakdown.scope,
        comments: scopeComments(
            context,
            `Devices, ${words}`,
            { ...breakdown.scope, filters: scope.filters },
            goalComments(goals, goal, breakdown.goalFrom),
        ),
        ...table,
    });
}
