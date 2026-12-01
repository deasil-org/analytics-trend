import type { ActivityRow } from "../../components/activity-table.tsx";
import type { Overview } from "../../routes/overview.tsx";
import type { ProjectContext } from "../dashboard.ts";
import type { Scope, ScopeBounds } from "../scope.ts";
import { NOW, SITE, projectContext } from "../test-fixtures.ts";

// An Overview in each of the shapes the chart rules distinguish,
// shared by the stories and the route tests so both show the same screens.
export type OverviewShape = "first-run" | "one-day" | "few" | "many";

type Props = {
    context: ProjectContext;
    scope: Scope;
    bounds: ScopeBounds;
    overview: Overview;
    activity: ActivityRow[];
    writeKey: string | null;
};

const DAY_MS = 86_400_000;
const today = Date.parse(NOW);
const day = (ago: number) => new Date(today - ago * DAY_MS).toISOString().slice(0, 10);
const THIRTY: Scope = { range: { kind: "preset", days: 30 }, filters: [] };

// Every day of the last 30, as the API sends them: a steady rise with a
// weekend dip over the last `days` days, deterministic so stories never move,
// and zeros before (the page turns the days before the project into gaps).
function series(days: number): Overview["series"] {
    return {
        bucket: "day",
        lines: [
            {
                value: "",
                points: Array.from({ length: 30 }, (_, i) => {
                    const ago = 29 - i;
                    const weekend = new Date(today - ago * DAY_MS).getUTCDay() % 6 === 0;
                    const value = ago < days ? Math.round((120 + i * 4) * (weekend ? 0.7 : 1)) : 0;
                    return { label: day(ago), value };
                }),
            },
        ],
    };
}

const EMPTY_DEVICES: Overview["devices"] = {
    browsers: [],
    systems: [],
    devices: [],
    recorded: 0,
    unrecorded: 0,
};

function overview(parts: Partial<Overview>): Overview {
    return {
        scope: { from: day(29), to: day(0), previous: { from: day(59), to: day(30) }, filters: [] },
        activeUsers: { dau: 0, wau: 0, mau: 0 },
        series: series(0),
        topEvents: [],
        eventsFrom: null,
        installs: 0,
        uninstalls: 0,
        totals: { events: 0, visitors: 0, newVisitors: 0 },
        previousTotals: { visitors: 0, newVisitors: 0 },
        countries: [],
        devices: EMPTY_DEVICES,
        visits: null,
        ...parts,
    };
}

const ACTIVITY: ActivityRow[] = [
    {
        id: "2",
        name: "affiliate_click",
        ts: new Date(today - 2 * 60_000).toISOString(),
        props: { path: "/guides/desk-setup", retailer: "link.amazon" },
        country: "CA",
        client: "web",
        visitor: "4088a04c",
    },
    {
        id: "1",
        name: "page_view",
        ts: new Date(today - 3 * 60_000).toISOString(),
        props: { path: "/guides/desk-setup" },
        country: "US",
        client: "web",
        visitor: "4088a04c",
    },
];

export function mockOverview(shape: OverviewShape): Props {
    // Created when its story begins, so the chart shows the days before as gaps,
    // not as zeros: a project created today has one day of data, not a month.
    const live = (createdAt: string) =>
        projectContext({ ...SITE, name: "Acme Shop", createdAt, lastEventAt: NOW });

    if (shape === "first-run") {
        return {
            context: projectContext({ ...SITE, name: "Acme Shop", lastEventAt: null }),
            scope: THIRTY,
            bounds: { first: SITE.createdAt.slice(0, 10), today: day(0) },
            overview: overview({}),
            activity: [],
            writeKey: "wk_0123456789abcdef",
        };
    }

    if (shape === "one-day") {
        return {
            context: live(`${day(0)}T09:00:00.000Z`),
            scope: THIRTY,
            bounds: { first: day(0), today: day(0) },
            overview: overview({
                activeUsers: { dau: 37, wau: 37, mau: 37 },
                series: series(1),
                topEvents: [
                    { name: "page_view", count: 112 },
                    { name: "affiliate_click", count: 9 },
                ],
                totals: { events: 121, visitors: 37, newVisitors: 37 },
                countries: [
                    { value: "CA", visitors: 21 },
                    { value: "US", visitors: 16 },
                ],
                devices: {
                    browsers: [
                        { value: "Chrome", visitors: 22 },
                        { value: "Safari", visitors: 15 },
                    ],
                    systems: [
                        { value: "Windows", visitors: 18 },
                        { value: "iOS", visitors: 19 },
                    ],
                    devices: [
                        { value: "desktop", visitors: 18 },
                        { value: "mobile", visitors: 19 },
                    ],
                    recorded: 37,
                    unrecorded: 0,
                },
            }),
            activity: ACTIVITY,
            writeKey: null,
        };
    }

    const days = shape === "few" ? 5 : 30;
    const rows = series(days);
    const visitors = shape === "few" ? 412 : 4910;
    return {
        context: live(shape === "few" ? `${day(4)}T09:00:00.000Z` : "2026-06-01T00:00:00.000Z"),
        scope: THIRTY,
        bounds: { first: shape === "few" ? day(4) : "2026-06-01", today: day(0) },
        overview: overview({
            activeUsers: { dau: rows.lines[0]!.points[29]!.value!, wau: 1210, mau: visitors },
            series: rows,
            topEvents: [
                { name: "page_view", count: shape === "few" ? 1604 : 18204 },
                { name: "affiliate_click", count: shape === "few" ? 58 : 612 },
                { name: "newsletter_signup", count: shape === "few" ? 4 : 41 },
                ...(shape === "many"
                    ? [
                          { name: "guide_scrolled", count: 33 },
                          { name: "search_used", count: 27 },
                          { name: "share_clicked", count: 12 },
                          { name: "print_opened", count: 5 },
                      ]
                    : []),
            ],
            totals: {
                events: shape === "few" ? 1666 : 18934,
                visitors,
                newVisitors: shape === "few" ? 380 : 1204,
            },
            visits: {
                current:
                    shape === "few"
                        ? { visits: 640, bounces: 301, bounceRate: 0.47, averageSeconds: 96 }
                        : { visits: 6120, bounces: 2448, bounceRate: 0.4, averageSeconds: 134 },
                previous:
                    shape === "few"
                        ? null
                        : { visits: 5480, bounces: 2302, bounceRate: 0.42, averageSeconds: 121 },
                from: null,
            },
            previousTotals:
                shape === "few"
                    ? { visitors: 0, newVisitors: 0 }
                    : { visitors: 4384, newVisitors: 1310 },
            countries: [
                { value: "CA", visitors: Math.round(visitors * 0.46) },
                { value: "US", visitors: Math.round(visitors * 0.31) },
                { value: "GB", visitors: Math.round(visitors * 0.09) },
                { value: "AU", visitors: Math.round(visitors * 0.05) },
                { value: "DE", visitors: Math.round(visitors * 0.03) },
                ...(shape === "many"
                    ? [
                          { value: "FR", visitors: 90 },
                          { value: "BR", visitors: 61 },
                          { value: "IN", visitors: 44 },
                      ]
                    : []),
            ],
            devices: {
                browsers: [
                    { value: "Chrome", visitors: Math.round(visitors * 0.58) },
                    { value: "Safari", visitors: Math.round(visitors * 0.3) },
                    { value: "Firefox", visitors: Math.round(visitors * 0.08) },
                    { value: "Edge", visitors: Math.round(visitors * 0.04) },
                ],
                systems: [
                    { value: "iOS", visitors: Math.round(visitors * 0.41) },
                    { value: "Windows", visitors: Math.round(visitors * 0.33) },
                    { value: "macOS", visitors: Math.round(visitors * 0.16) },
                    { value: "Android", visitors: Math.round(visitors * 0.1) },
                ],
                devices: [
                    { value: "mobile", visitors: Math.round(visitors * 0.52) },
                    { value: "desktop", visitors: Math.round(visitors * 0.44) },
                    { value: "tablet", visitors: Math.round(visitors * 0.04) },
                ],
                recorded: visitors,
                unrecorded: shape === "many" ? 38 : 0,
            },
        }),
        activity: ACTIVITY,
        writeKey: null,
    };
}
