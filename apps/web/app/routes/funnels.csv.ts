import type { Cell } from "../lib/csv.ts";
import { csvResponse, scopeComments } from "../lib/report-csv.server.ts";
import { loader as page } from "./funnels.tsx";

// A funnel's steps as a CSV. A step reached by fewer
// than 5 visitors is withheld here as on the screen: never its count, and
// never a percentage that would give it away.

const WINDOWS: Record<string, string> = { "1h": "1 hour", "1d": "1 day", "7d": "7 days" };
const ratio = (part: number | null, whole: number | null): Cell =>
    part === null || whole === null || whole === 0 ? null : part / whole;

export async function loader(args: { request: Request; params: { projectId?: string } }) {
    const { context, scope, funnels, chosen, report } = await page(args);
    const funnel = funnels.find((each) => each.id === chosen);
    if (!funnel || !report) throw new Response("No such funnel", { status: 404 });

    const first = report.steps[0]?.visitors ?? null;
    return csvResponse({
        context,
        report: "funnel",
        tab: funnel.name,
        scope: report.scope,
        comments: scopeComments(
            context,
            `Funnel, ${funnel.name}`,
            { ...report.scope, filters: scope.filters },
            [
                `Window: within ${WINDOWS[report.window] ?? report.window} of the first step`,
                ...(report.from > report.scope.from
                    ? [`Funnels cover the last 90 days: counted from ${report.from}.`]
                    : []),
                "A step reached by fewer than 5 visitors is not shown.",
            ],
        ),
        header: ["step", "goal", "visitors", "of_first", "from_before"],
        rows: report.steps.map((step, index) => {
            const before = index === 0 ? null : (report.steps[index - 1]?.visitors ?? null);
            return [
                index + 1,
                step.name,
                step.withheld ? "fewer than 5" : (step.visitors ?? 0),
                index === 0 ? null : ratio(step.visitors, first),
                index === 0 ? null : ratio(step.visitors, before),
            ];
        }),
    });
}
