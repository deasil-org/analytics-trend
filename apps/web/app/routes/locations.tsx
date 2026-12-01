import { TabLinks, Text } from "deasil-components";
import { useLocale, useT, metaT, type MetaArgs } from "../i18n/react.tsx";
import { useLoaderData } from "react-router";
import { ReportView, UnrecordedNote, type Breakdown } from "../components/report.tsx";
import { Choropleth } from "../maps/choropleth.tsx";
import { loadRegions, loadWorld } from "../maps/shapes.ts";
import { apiFetch, ensureOk } from "../lib/api.ts";
import {
    countryName,
    languageName,
    peopleWord,
    projectHref,
    type ProjectContext,
} from "../lib/dashboard.ts";
import { loadProjectContext } from "../lib/dashboard.server.ts";
import {
    goalParams,
    goalQuery,
    chosenGoal,
    readGoalChart,
    type Goal,
    type GoalChart,
} from "../lib/goals.ts";
import { loadGoals } from "../lib/goals.server.ts";
import {
    addFilter,
    apiQuery,
    boundsFor,
    readScope,
    removeFilter,
    withScope,
    type Scope,
    type ScopeBounds,
} from "../lib/scope.ts";
import { DOCS_URL, privateMeta } from "../lib/seo.ts";

export function meta({ matches = [] }: MetaArgs = {}) {
    return privateMeta(metaT(matches, "dashboard").t("sectionLocations"));
}

export type LocationView = "country" | "language";

// The day languages started being recorded: nothing
// before it can have one, and the page says so rather than show a gap, in
// the page's language.
const LANGUAGES_FROM = new Date("2026-10-12T00:00:00Z");
const languagesFrom = (locale: string) =>
    new Intl.DateTimeFormat(locale, {
        day: "numeric",
        month: "long",
        year: "numeric",
        timeZone: "UTC",
    }).format(LANGUAGES_FROM);

function readView(url: URL): LocationView {
    return url.searchParams.get("view") === "language" ? "language" : "country";
}

// Countries is the default, so its links leave `view` out.
function viewParams(view: LocationView): Record<string, string> {
    return view === "country" ? {} : { view };
}

/**
 * Where visitors are, from countries down to regions: filtering
 * to a country turns the page into that country's states, provinces and
 * territories. The map sits above the trend, drawing the same rows.
 *
 * And what they read, on the Languages tab. Filters carry
 * across the two tabs, which is how they cross-reference: a country filter
 * lists that country's languages, and a language filter maps where it is read.
 */
export function LocationsView({
    context,
    scope,
    bounds,
    view = "country",
    breakdown,
    goals = [],
    goal = null,
    goalChart = "rate",
}: {
    context: ProjectContext;
    scope: Scope;
    bounds: ScopeBounds;
    view?: LocationView;
    breakdown: Breakdown;
    goals?: Goal[];
    goal?: string | null;
    goalChart?: GoalChart;
}) {
    const td = useT("dashboard");
    const tr = useT("reports");
    const locale = useLocale();
    const own = (each: LocationView) => ({ ...viewParams(each), ...goalParams(goal, goalChart) });
    const extra = own(view);
    const country = scope.filters.find((filter) => filter.dimension === "country")?.value ?? null;
    const region = scope.filters.find((filter) => filter.dimension === "region")?.value;
    const { kind } = context.project;
    const unlisted = country !== null && breakdown.regionsListed === false;
    const path = projectHref(context.project.id, "locations");
    const people = peopleWord(kind, td);

    const tabs = (
        <TabLinks
            label={tr("locationReports")}
            items={(
                [
                    ["country", tr("countries")],
                    ["language", tr("languages")],
                ] as const
            ).map(([each, label]) => ({
                href: withScope(path, scope, own(each)),
                label,
                current: each === view,
            }))}
        />
    );

    if (view === "language") {
        return (
            <ReportView
                context={context}
                scope={scope}
                bounds={bounds}
                section="locations"
                title={td("sectionLocations")}
                breakdown={breakdown}
                extra={extra}
                goals={goals}
                goalChart={goalChart}
                tabs={tabs}
                table={{
                    heading: tr("languages"),
                    nameHeading: tr("language"),
                    labelOf: (code: string) => languageName(code, locale),
                    filter: "language",
                    filterWord: tr("wordLanguage"),
                }}
                notes={
                    <>
                        <UnrecordedNote
                            count={breakdown.unrecorded}
                            kind={kind}
                            what={tr("wordLanguage")}
                            why={tr("whyLanguage")}
                        />
                        <Text muted className="panel-note">
                            {tr("languagesFrom", { day: languagesFrom(tr.locale) })}
                        </Text>
                    </>
                }
            />
        );
    }

    // The world without a country filter; a listed country's regions with one.
    // An unlisted country has no shapes to draw.
    const lead = unlisted ? null : (
        <Choropleth
            title={tr(country ? "mapByRegion" : "mapByCountry", { people })}
            unit={people}
            view={country ? { kind: "country", code: country } : { kind: "world" }}
            load={country ? () => loadRegions(country) : loadWorld}
            rows={breakdown.rows.map((row) => ({
                key: row.value,
                label: country ? row.value : countryName(row.value, locale),
                count: row.visitors,
                href: withScope(
                    path,
                    addFilter(scope, {
                        dimension: country ? "region" : "country",
                        value: row.value,
                    }),
                    extra,
                ),
            }))}
            denominator={breakdown.recorded}
            {...(region ? { highlight: region } : {})}
            {...(country
                ? {
                      head: (
                          <a href={withScope(path, removeFilter(scope, "country"), extra)}>
                              {tr("world")}
                          </a>
                      ),
                  }
                : {})}
        />
    );

    return (
        <ReportView
            context={context}
            scope={scope}
            bounds={bounds}
            section="locations"
            title={td("sectionLocations")}
            breakdown={breakdown}
            extra={extra}
            goals={goals}
            goalChart={goalChart}
            tabs={tabs}
            lead={lead}
            table={
                country
                    ? {
                          heading: tr("regionsOf", { country: countryName(country, locale) }),
                          nameHeading: tr("region"),
                          labelOf: (value) => value,
                          filter: "region",
                          filterWord: tr("wordRegion"),
                      }
                    : {
                          heading: tr("countries"),
                          nameHeading: tr("country"),
                          labelOf: (code: string) => countryName(code, locale),
                          filter: "country",
                          filterWord: tr("wordCountry"),
                      }
            }
            // A country whose regions are not recorded has one thing to say, and
            // nothing else: an empty table and an "unrecorded" count would blame the
            // visitors for what is a property of the country.
            empty={
                unlisted ? (
                    <Text muted>
                        {tr.rich(
                            "regionsListed",
                            {},
                            {
                                link: (chunks) => (
                                    <a href={`${DOCS_URL}guide/what-is-analyticstrend`}>{chunks}</a>
                                ),
                            },
                        )}
                    </Text>
                ) : undefined
            }
            notes={
                unlisted ? null : (
                    <UnrecordedNote
                        count={breakdown.unrecorded}
                        kind={kind}
                        what={tr(country ? "wordRegion" : "wordCountry")}
                        why={tr("whyLocation")}
                    />
                )
            }
        />
    );
}

export async function loader({
    request,
    params,
}: {
    request: Request;
    params: { projectId?: string };
}) {
    const context = await loadProjectContext(request, params.projectId);
    const bounds = boundsFor(context.project, context.now);
    const url = new URL(request.url);
    const scope = readScope(url, bounds);
    const country = scope.filters.some((filter) => filter.dimension === "country");
    const view = readView(url);
    const goals = await loadGoals(context, request);
    const goal = chosenGoal(url, goals);
    const dimension = view === "language" ? "language" : country ? "region" : "country";

    const response = await apiFetch(
        `${context.apiBase}/breakdown?dimension=${dimension}&${apiQuery(scope)}${goalQuery(goal)}`,
        {},
        request,
    );
    ensureOk("Locations", response);

    return {
        context,
        scope,
        bounds,
        view,
        breakdown: (await response.json()) as Breakdown,
        goals,
        goal,
        goalChart: readGoalChart(url),
    };
}

export default function LocationsRoute() {
    return <LocationsView {...useLoaderData<typeof loader>()} />;
}
