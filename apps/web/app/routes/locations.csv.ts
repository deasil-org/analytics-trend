import { countryName, languageName } from "../lib/dashboard.ts";
import {
    breakdownTable,
    csvResponse,
    goalComments,
    scopeComments,
} from "../lib/report-csv.server.ts";
import { loader as page } from "./locations.tsx";

// The Locations table as a CSV: countries, each code
// beside its name, or a filtered country's regions; on the Languages tab,
// languages the same way.
export async function loader(args: { request: Request; params: { projectId?: string } }) {
    const { context, scope, view, breakdown, goals, goal } = await page(args);
    const country = scope.filters.find((filter) => filter.dimension === "country")?.value;
    const of = country ? ` of ${countryName(country, "en")}` : "";
    const shape =
        view === "language"
            ? {
                  tab: "languages",
                  title: `Locations, languages${of}`,
                  table: breakdownTable(breakdown, {
                      names: ["code", "language"],
                      nameCells: (value) => [value, languageName(value, "en")],
                  }),
              }
            : country
              ? {
                    tab: "regions",
                    title: `Locations, regions${of}`,
                    table: breakdownTable(breakdown, {
                        names: ["region"],
                        nameCells: (value) => [value],
                    }),
                }
              : {
                    tab: "countries",
                    title: "Locations, countries",
                    table: breakdownTable(breakdown, {
                        names: ["code", "country"],
                        nameCells: (value) => [value, countryName(value, "en")],
                    }),
                };
    return csvResponse({
        context,
        report: "locations",
        tab: shape.tab,
        scope: breakdown.scope,
        comments: scopeComments(
            context,
            shape.title,
            { ...breakdown.scope, filters: scope.filters },
            goalComments(goals, goal, breakdown.goalFrom),
        ),
        ...shape.table,
    });
}
