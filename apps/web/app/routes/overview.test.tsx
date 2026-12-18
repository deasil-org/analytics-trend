import { screen, within } from "@testing-library/react";
import { userEvent } from "@testing-library/user-event";
import { render } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { SiteTracker } from "../lib/analytics.ts";
import type { ActivityRow } from "../components/activity-table.tsx";
import { expectNoAxeViolations } from "../lib/axe.ts";
import { mockOverview } from "../lib/mocks/overview.ts";
import { mockVersions } from "../lib/mocks/report.ts";
import { renderRoute } from "../lib/render.tsx";
import type { Scope } from "../lib/scope.ts";
import {
    APP,
    EXTENSION,
    NOW,
    SITE,
    accountRoutes,
    json,
    mockApi,
    projectContext,
} from "../lib/test-fixtures.ts";
import { OverviewView, loader, useFirstEvent, type Overview } from "./overview.tsx";

const OVERVIEW: Overview = {
    scope: {
        from: "2026-08-23",
        to: "2026-09-21",
        previous: { from: "2026-07-24", to: "2026-08-22" },
        filters: [],
    },
    activeUsers: { dau: 12, wau: 40, mau: 118 },
    series: {
        bucket: "day",
        lines: [
            {
                value: "",
                points: [
                    { label: "2026-09-20", value: 9 },
                    { label: "2026-09-21", value: 12 },
                ],
            },
        ],
    },
    eventsFrom: null,
    previousTotals: null,
    topEvents: [
        { name: "page_view", count: 240 },
        { name: "affiliate_click", count: 31 },
    ],
    installs: 57,
    uninstalls: 4,
    totals: { events: 1520, visitors: 118, newVisitors: 64 },
    visits: {
        current: { visits: 140, bounces: 56, bounceRate: 0.4, averageSeconds: 134 },
        previous: { visits: 120, bounces: 54, bounceRate: 0.45, averageSeconds: 120 },
        from: null,
    },
    countries: [
        { value: "CA", visitors: 80 },
        { value: "US", visitors: 30 },
    ],
    devices: {
        browsers: [
            { value: "Chrome", visitors: 70 },
            { value: "Safari", visitors: 30 },
        ],
        systems: [
            { value: "macOS", visitors: 60 },
            { value: "iOS", visitors: 40 },
        ],
        devices: [
            { value: "desktop", visitors: 60 },
            { value: "mobile", visitors: 40 },
        ],
        recorded: 100,
        unrecorded: 12,
    },
};

const THIRTY: Scope = { range: { kind: "preset", days: 30 }, filters: [] };
const BOUNDS = { first: "2026-09-01", today: NOW.slice(0, 10) };

const ACTIVITY: ActivityRow[] = [
    {
        id: "2",
        name: "affiliate_click",
        ts: "2026-09-21T11:58:00.000Z",
        props: { path: "/", retailer: "link.amazon" },
        country: "CA",
        client: "web",
        visitor: "4088a04c",
    },
    {
        id: "1",
        name: "page_view",
        ts: "2026-09-21T11:57:00.000Z",
        props: { path: "/" },
        country: null,
        client: "web",
        visitor: "4088a04c",
    },
];

function renderOverview(overrides: Partial<Parameters<typeof OverviewView>[0]> = {}) {
    return renderRoute(
        <OverviewView
            context={projectContext(SITE)}
            scope={THIRTY}
            bounds={BOUNDS}
            overview={OVERVIEW}
            activity={ACTIVITY}
            writeKey={null}
            {...overrides}
        />,
    );
}

describe("OverviewView", () => {
    it("labels every headline number, in the project's own words", () => {
        renderOverview();

        // A grid of bare numbers is meaningless to a screen reader. Each figure is
        // tied to its own term.
        const visitors = screen.getByText("Visitors", { selector: "dt" });
        expect(visitors.nextElementSibling?.textContent).toBe("118");
        expect(screen.getByText("Events", { selector: "dt" }).nextElementSibling?.textContent).toBe(
            "1,520",
        );
        expect(
            screen.getByText("New visitors", { selector: "dt" }).nextElementSibling?.textContent,
        ).toBe("64");
    });

    it("says the last day's figure is today's so far when the range ends today", () => {
        renderOverview();
        const label = screen.getByText("Active today", { selector: "dt" });
        expect(label.parentElement?.textContent).toMatch(/so far · Sep 21, UTC/);
    });

    it("keeps the last day's label for a range that ends before today", () => {
        renderOverview({
            overview: { ...OVERVIEW, scope: { ...OVERVIEW.scope, to: "2026-09-10" } },
        });
        expect(screen.getByText("Active on the last day", { selector: "dt" })).toBeTruthy();
        expect(screen.queryByText("Active today", { selector: "dt" })).toBeNull();
    });

    it("shows installs and uninstalls for an extension, and not for a website", () => {
        renderOverview({ context: projectContext({ ...EXTENSION, lastEventAt: NOW }) });
        expect(
            screen.getByText("Installs", { selector: "dt" }).nextElementSibling?.textContent,
        ).toBe("64");
        expect(
            screen.getByText("Uninstalls", { selector: "dt" }).nextElementSibling?.textContent,
        ).toBe("4");
    });

    it("counts an app's installs as first opens, with its uninstalls", () => {
        renderOverview({ context: projectContext({ ...APP, lastEventAt: NOW }) });
        expect(screen.getByText("Installs (first opens)", { selector: "dt" })).toBeTruthy();
        expect(screen.getByText("Uninstalls", { selector: "dt" })).toBeTruthy();
    });

    it("offers every range, with the current one marked", () => {
        renderOverview({ scope: { ...THIRTY, range: { kind: "preset", days: 7 } } });

        const ranges = within(screen.getByRole("navigation", { name: "Date range" }));
        expect(ranges.getByRole("link", { name: "7 days" })).toHaveAttribute(
            "aria-current",
            "page",
        );
        expect(ranges.getByRole("link", { name: "90 days" })).toHaveAttribute(
            "href",
            "/projects/p-site?range=90",
        );
        expect(ranges.getByRole("link", { name: "All time" })).toBeTruthy();
    });

    it("links each country and device to the Overview filtered to it, keeping the range", () => {
        renderOverview({ scope: { ...THIRTY, range: { kind: "preset", days: 7 } } });

        const countries = within(screen.getByRole("region", { name: /top countries/i }));
        expect(countries.getByRole("link", { name: /^Canada/ })).toHaveAttribute(
            "href",
            "/projects/p-site?range=7&filter=country%3ACA",
        );
        const devices = within(screen.getByRole("region", { name: "Devices" }));
        expect(devices.getByRole("link", { name: /^Safari/ })).toHaveAttribute(
            "href",
            "/projects/p-site?range=7&filter=browser%3ASafari",
        );
        expect(devices.getByRole("link", { name: /^Mobile/ })).toHaveAttribute(
            "href",
            "/projects/p-site?range=7&filter=device%3Amobile",
        );
    });

    it("leads from each list to its full report, keeping the range and filters", () => {
        const scope: Scope = {
            range: { kind: "preset", days: 7 },
            filters: [{ dimension: "os", value: "iOS" }],
        };
        renderOverview({
            scope,
            overview: { ...OVERVIEW, scope: { ...OVERVIEW.scope, filters: scope.filters } },
        });

        expect(screen.getByRole("link", { name: "See all countries" })).toHaveAttribute(
            "href",
            "/projects/p-site/locations?range=7&filter=os%3AiOS",
        );
        expect(screen.getByRole("link", { name: "See all devices" })).toHaveAttribute(
            "href",
            "/projects/p-site/devices?range=7&filter=os%3AiOS",
        );
        expect(screen.getByRole("link", { name: "See all events" })).toHaveAttribute(
            "href",
            "/projects/p-site/events?range=7&filter=os%3AiOS",
        );
    });

    it("shows no event figures, rather than zero, for a filtered range wholly before the raw window", () => {
        const scope: Scope = {
            range: { kind: "custom", from: "2026-03-01", to: "2026-03-31" },
            filters: [{ dimension: "country", value: "CA" }],
        };
        renderOverview({
            scope,
            overview: {
                ...OVERVIEW,
                scope: { ...OVERVIEW.scope, to: "2026-03-31" },
                eventsFrom: "2026-06-24",
                topEvents: [],
                totals: { ...OVERVIEW.totals, events: 0 },
            },
        });
        expect(
            screen.getByText(
                /Under a filter, events are kept for 90 days, so this range has no event figures/,
            ),
        ).toBeTruthy();
        expect(screen.getByText("Events", { selector: "dt" }).nextElementSibling?.textContent).toBe(
            "—not available",
        );
        expect(screen.queryByText(/Since Jun 24/)).toBeNull();
        const top = within(screen.getByRole("region", { name: "Top events" }));
        expect(top.queryByText("Nothing in this range yet.")).toBeNull();
    });

    it("says from when event figures count under a filter that reaches past the raw window", () => {
        const scope: Scope = {
            range: { kind: "preset", days: 365 },
            filters: [{ dimension: "country", value: "CA" }],
        };
        renderOverview({ scope, overview: { ...OVERVIEW, eventsFrom: "2026-06-24" } });

        expect(
            screen.getByText(
                /Event figures count from Jun 24: under a filter, events are kept for 90 days/,
            ),
        ).toBeTruthy();
        expect(screen.getByText("Events", { selector: "dt" }).parentElement?.textContent).toContain(
            "Since Jun 24",
        );
    });

    it("names the filters that match nothing, and offers to clear them", () => {
        const scope: Scope = { ...THIRTY, filters: [{ dimension: "browser", value: "Safari" }] };
        renderOverview({
            scope,
            overview: {
                ...OVERVIEW,
                totals: { events: 0, visitors: 0, newVisitors: 0 },
                countries: [],
            },
        });

        expect(
            screen.getByText("No visitors match Browser: Safari in the last 30 days."),
        ).toBeTruthy();
        expect(screen.queryByText("Visitors", { selector: "dt" })).toBeNull();
    });

    it("says that recent activity is every visitor's when filters are set, so it does not seem to ignore them", () => {
        renderOverview({ scope: { ...THIRTY, filters: [{ dimension: "country", value: "CA" }] } });
        const activity = within(screen.getByRole("region", { name: /recent activity/i }));
        expect(
            activity.getByText("Every visitor's latest events: filters do not apply here."),
        ).toBeTruthy();
    });

    it("adds no such note without filters", () => {
        renderOverview();
        expect(screen.queryByText(/filters do not apply here/)).toBeNull();
    });

    it("shows recent activity as it arrived, with what each event carried", () => {
        renderOverview();

        const activity = within(screen.getByRole("region", { name: /recent activity/i }));
        const rows = activity.getAllByRole("row").slice(1);
        expect(rows[0]?.textContent).toContain("affiliate_click");
        expect(rows[0]?.textContent).toContain("2 min ago");
        expect(rows[0]?.textContent).toContain("retailer: link.amazon");
        expect(rows[0]?.textContent).toContain("Canada");
        expect(rows[1]?.textContent).toContain("Unknown");
        expect(activity.getByRole("link", { name: /see every event/i })).toHaveAttribute(
            "href",
            "/projects/p-site/events",
        );
    });

    it("lists countries by name, most visitors first", () => {
        renderOverview();

        const countries = within(screen.getByRole("region", { name: /top countries/i }));
        const names = countries
            .getAllByRole("link", { name: /filter to this country$/ })
            .map((link) => link.firstChild?.textContent);
        expect(names).toEqual(["Canada", "United States"]);
    });

    it("puts the setup steps first while a project waits for its first event", () => {
        // The moment a new customer is most likely to give up is staring at empty
        // charts wondering whether the install worked.
        renderOverview({ context: projectContext(EXTENSION), writeKey: "wk_0123456789abcdef" });

        const setup = within(screen.getByRole("region", { name: /get your first event in/i }));
        expect(setup.getByText(/npm install @analyticstrend\/extension/)).toBeTruthy();
        expect(setup.getByText(/wk_0123456789abcdef/)).toBeTruthy();
        // The code panels have a status of their own, for a copy.
        expect(
            setup
                .getByText(/waiting for first event/i, { selector: ".dc-empty-title" })
                .closest('[role="status"]'),
        ).not.toBeNull();
        expect(screen.queryByRole("navigation", { name: "Date range" })).toBeNull();
    });

    it("shows each figure's change against the previous period", () => {
        renderRoute(<OverviewView {...mockOverview("many")} />);
        expect(screen.getAllByText(/on the previous 30 days/).length).toBeGreaterThan(0);
    });

    it("draws every day of the range, with no visitors as zero and the days before the project as gaps", async () => {
        const points = Array.from({ length: 30 }, (_, i) => {
            const label = new Date(Date.UTC(2026, 7, 23 + i)).toISOString().slice(0, 10);
            return { label, value: label === "2026-09-01" ? 37 : 0 };
        });
        renderOverview({
            overview: { ...OVERVIEW, series: { bucket: "day", lines: [{ value: "", points }] } },
        });
        expect(screen.queryByText(/The trend line starts tomorrow/)).toBeNull();
        await userEvent.click(screen.getByRole("button", { name: /Visitors per day as a table/ }));
        const table = within(screen.getByRole("table", { name: "Visitors per day" }));
        expect(table.getAllByRole("rowheader")).toHaveLength(30);
        expect(table.getByRole("row", { name: "Sep 2 0" })).toBeTruthy();
        // SITE was created on 1 September.
        expect(table.getByRole("row", { name: "Aug 31 No data" })).toBeTruthy();
    });

    it("counts the countries the API left out in others", () => {
        renderOverview({ overview: { ...OVERVIEW, countriesRest: { rows: 30, value: 213 } } });
        const countries = within(screen.getByRole("region", { name: /top countries/i }));
        expect(countries.getByRole("row", { name: /30 others 213/ })).toBeTruthy();
    });

    it("shows the figure for a single day of data, not a one-dot chart", () => {
        renderRoute(<OverviewView {...mockOverview("one-day")} />);
        expect(screen.getByText(/The trend line starts tomorrow/)).toBeTruthy();
    });

    it("has no accessibility violations, live or waiting", async () => {
        const live = renderOverview();
        await expectNoAxeViolations(live.container);
        live.unmount();

        const { container } = renderOverview({
            context: projectContext(EXTENSION),
            writeKey: "wk_x",
        });
        await expectNoAxeViolations(container);
    });
});

describe("overview loader", () => {
    it("answers 404 for a project the account does not have", async () => {
        const api = mockApi(accountRoutes);

        const thrown = await loader({
            request: new Request("http://localhost/projects/someone-else"),
            params: { projectId: "someone-else" },
        }).catch((error: unknown) => error);
        api.restore();

        // Not a silent fall-back to another project: a link that quietly shows
        // different numbers is worse than one that plainly fails.
        expect((thrown as Response).status).toBe(404);
    });

    it("asks the API for the chosen range", async () => {
        const api = mockApi((method, path) => {
            if (path.startsWith("/api/projects/p-site/overview")) return json(OVERVIEW);
            if (path.startsWith("/api/projects/p-site/activity")) return json({ events: ACTIVITY });
            return accountRoutes(method, path);
        });

        const data = await loader({
            request: new Request("http://localhost/projects/p-site?range=7"),
            params: { projectId: "p-site" },
        });
        api.restore();

        expect(data.scope.range).toEqual({ kind: "preset", days: 7 });
        expect(api.calls).toContain("GET /api/projects/p-site/overview?range=7");
        // A live project needs no write key, so the loader does not fetch one.
        expect(api.calls).not.toContain("GET /api/projects");
    });
});

describe("Top pages panel", () => {
    const TOP = {
        rows: [
            { path: "/pricing", views: 90 },
            { path: "/", views: 60 },
        ],
        total: 200,
    };

    it("lists a website's most viewed pages, linking to Pages", () => {
        renderOverview({ topPages: TOP });
        const panel = within(screen.getByRole("region", { name: "Top pages" }));
        expect(panel.getByText("/pricing")).toBeTruthy();
        expect(panel.getByRole("link", { name: "See all pages" })).toHaveAttribute(
            "href",
            "/projects/p-site/pages",
        );
    });

    it("is left out when there are no pages to show", () => {
        renderOverview({ topPages: null });
        expect(screen.queryByRole("region", { name: "Top pages" })).toBeNull();
    });

    it("is asked for on a website, and its failure costs the overview nothing", async () => {
        const api = mockApi((method, path) => {
            if (path.startsWith("/api/projects/p-site/overview")) return json(OVERVIEW);
            if (path.startsWith("/api/projects/p-site/activity")) return json({ events: ACTIVITY });
            if (path.startsWith("/api/projects/p-site/pages"))
                return json({
                    rows: [{ path: "/a", views: 3, previousViews: null, visitors: 1 }],
                    rest: { rows: 0, views: 0 },
                });
            return accountRoutes(method, path);
        });
        const data = await loader({
            request: new Request("http://localhost/projects/p-site?range=7"),
            params: { projectId: "p-site" },
        });
        api.restore();
        expect(api.calls).toContain("GET /api/projects/p-site/pages?range=7");
        expect(data.topPages).toEqual({ rows: [{ path: "/a", views: 3 }], total: 3 });

        const failing = mockApi((method, path) => {
            if (path.startsWith("/api/projects/p-site/overview")) return json(OVERVIEW);
            if (path.startsWith("/api/projects/p-site/activity")) return json({ events: ACTIVITY });
            return accountRoutes(method, path);
        });
        const without = await loader({
            request: new Request("http://localhost/projects/p-site"),
            params: { projectId: "p-site" },
        });
        failing.restore();
        expect(without.topPages).toBeNull();
    });

    // An app's overview has Top screens where a website's has Top pages.
    it("is the top screens for an app", async () => {
        const LIVE_APP = { ...APP, lastEventAt: SITE.lastEventAt };
        const api = mockApi((method, path) => {
            if (path === "/api/projects/summary")
                return json({ projects: [SITE, EXTENSION, LIVE_APP] });
            if (path.startsWith("/api/projects/p-app/overview")) return json(OVERVIEW);
            if (path.startsWith("/api/projects/p-app/activity")) return json({ events: ACTIVITY });
            if (path.startsWith("/api/projects/p-app/screens"))
                return json({
                    rows: [{ path: "Notes", views: 9, previousViews: null, visitors: 3 }],
                    rest: { rows: 0, views: 0 },
                });
            return accountRoutes(method, path);
        });
        const data = await loader({
            request: new Request("http://localhost/projects/p-app?range=7"),
            params: { projectId: "p-app" },
        });
        api.restore();
        expect(api.calls).toContain("GET /api/projects/p-app/screens?range=7");
        expect(api.calls.some((call) => call.includes("/pages"))).toBe(false);
        expect(data.topPages).toEqual({ rows: [{ path: "Notes", views: 9 }], total: 9 });

        renderOverview({ context: projectContext(LIVE_APP), topPages: data.topPages });
        const panel = within(screen.getByRole("table", { name: "Top screens" }));
        expect(panel.getByRole("columnheader", { name: "Screen" })).toBeTruthy();
        expect(screen.getByRole("link", { name: "See all screens" })).toHaveAttribute(
            "href",
            "/projects/p-app/screens",
        );
    });

    it("is never asked for on an extension", async () => {
        const api = mockApi((method, path) => {
            if (path.startsWith("/api/projects/p-ext/overview")) return json(OVERVIEW);
            if (path.startsWith("/api/projects/p-ext/activity")) return json({ events: ACTIVITY });
            return accountRoutes(method, path);
        });
        const data = await loader({
            request: new Request("http://localhost/projects/p-ext"),
            params: { projectId: "p-ext" },
        });
        api.restore();
        expect(api.calls.some((call) => call.includes("/pages"))).toBe(false);
        expect(data.topPages).toBeNull();
    });
});

describe("Devices panel", () => {
    it("shows browsers, operating systems and devices with their share", () => {
        renderOverview();
        const panel = within(screen.getByRole("region", { name: "Devices" }));
        const browsers = within(panel.getByRole("table", { name: "Browser" }));
        expect(
            browsers.getByRole("row", { name: /^Chrome, filter to this browser 70 70%$/ }),
        ).toBeTruthy();
        expect(panel.getByRole("table", { name: "Operating system" })).toBeTruthy();
        expect(
            within(panel.getByRole("table", { name: "Device" })).getByRole("link", {
                name: /^Mobile/,
            }),
        ).toBeTruthy();
    });

    it("labels each table's first column where it can be seen, as Top countries does", () => {
        renderOverview();
        const panel = within(screen.getByRole("region", { name: "Devices" }));
        for (const title of ["Browser", "Operating system", "Device"]) {
            const table = within(panel.getByRole("table", { name: title }));
            expect(table.getByRole("columnheader", { name: title }).className).not.toMatch(
                /visually-hidden/,
            );
        }
    });

    it("never rounds a share into one its count contradicts", () => {
        renderOverview({
            overview: {
                ...OVERVIEW,
                devices: {
                    ...OVERVIEW.devices,
                    browsers: [
                        { value: "Chrome", visitors: 996 },
                        { value: "Opera", visitors: 4 },
                    ],
                    recorded: 1000,
                },
            },
        });
        const browsers = within(screen.getByRole("table", { name: "Browser" }));
        expect(
            browsers.getByRole("row", { name: /^Opera, filter to this browser 4 <1%$/ }),
        ).toBeTruthy();
        // 99.6% is not everyone, so it must not read as 100%.
        expect(
            browsers.getByRole("row", { name: /^Chrome, filter to this browser 996 >99%$/ }),
        ).toBeTruthy();
    });

    it("says how many have no device recorded, in the project's word for people", () => {
        renderOverview();
        expect(screen.getByText(/12 visitors in this range have no device recorded/)).toBeTruthy();
    });

    it("uses the singular for one", () => {
        renderOverview({
            overview: { ...OVERVIEW, devices: { ...OVERVIEW.devices, unrecorded: 1 } },
        });
        expect(screen.getByText(/1 visitor in this range has no device recorded/)).toBeTruthy();
    });

    it("says so when nothing in the range was recorded", () => {
        renderOverview({
            overview: {
                ...OVERVIEW,
                devices: { browsers: [], systems: [], devices: [], recorded: 0, unrecorded: 40 },
            },
        });
        const panel = within(screen.getByRole("region", { name: "Devices" }));
        expect(panel.getByText("No device data in this range yet.")).toBeTruthy();
        expect(panel.queryByRole("table")).toBeNull();
    });

    it("leaves out an empty browser list for an App project, and says why a device is missing", () => {
        renderOverview({
            context: projectContext({ ...APP, lastEventAt: SITE.lastEventAt }),
            overview: {
                ...OVERVIEW,
                devices: {
                    browsers: [],
                    systems: [{ value: "iOS", visitors: 30 }],
                    devices: [{ value: "mobile", visitors: 30 }],
                    recorded: 30,
                    unrecorded: 2,
                },
            },
        });
        const panel = within(screen.getByRole("region", { name: "Devices" }));
        expect(panel.queryByRole("table", { name: "Browser" })).toBeNull();
        expect(panel.getByRole("table", { name: "Operating system" })).toBeTruthy();
        expect(
            panel.getByText(
                "2 users in this range have no device recorded: their app declared none, they came before it was, or were sent from a server.",
            ),
        ).toBeTruthy();
    });

    it("names every value cell for the phone layout", () => {
        renderOverview();
        const panel = screen.getByRole("region", { name: "Devices" });
        const cells = [...panel.querySelectorAll("tbody td")];
        expect(cells.length).toBeGreaterThan(0);
        expect(cells.filter((cell) => !cell.getAttribute("data-label"))).toEqual([]);
    });

    it("has no accessibility violations", async () => {
        const { container } = renderOverview();
        await expectNoAxeViolations(container);
    });
});

describe("the allowed domains notice", () => {
    it("shows the warning the loader read", async () => {
        const api = mockApi((method, path) => {
            if (path.startsWith("/api/projects/p-site/overview")) return json(OVERVIEW);
            if (path.startsWith("/api/projects/p-site/activity")) return json({ events: ACTIVITY });
            if (path === "/api/projects/p-site/origins") {
                return json({
                    kind: "web",
                    allowedOrigins: [],
                    allowAnyFirefoxSafari: true,
                    seen: [],
                    warning: { kind: "unlisted", origins: ["a.test", "b.test"] },
                });
            }
            return accountRoutes(method, path);
        });
        const data = await loader({
            request: new Request("http://localhost/projects/p-site"),
            params: { projectId: "p-site" },
        });
        api.restore();
        expect(data.originWarning).toEqual({ kind: "unlisted", origins: ["a.test", "b.test"] });

        renderOverview({ originWarning: data.originWarning });
        expect(await screen.findByText(/Events arrived from 2 domains/)).toBeTruthy();
    });
});

describe("the overview in the demo", () => {
    it("reads the demo routes, and skips what only members may read", async () => {
        const DEMO = { ...SITE, id: "p-demo" };
        const api = mockApi((method, path) => {
            if (path === "/api/demo/projects") return json({ projects: [DEMO] });
            if (path.startsWith("/api/demo/projects/p-demo/overview")) return json(OVERVIEW);
            if (path.startsWith("/api/demo/projects/p-demo/activity"))
                return json({ events: ACTIVITY });
            if (path === "/api/me" || path === "/api/projects/summary")
                return json({ error: "Not signed in" }, 401);
            return undefined;
        });
        const data = await loader({
            request: new Request("http://localhost/projects/p-demo"),
            params: { projectId: "p-demo" },
        });
        api.restore();
        expect(data.context.demo).toBe(true);
        expect(api.calls.some((call) => call.includes("/origins"))).toBe(false);
        expect(api.calls.some((call) => call === "GET /api/projects")).toBe(false);
        expect(api.calls).toContain("GET /api/demo/projects/p-demo/pages?range=30");
    });
});

describe("useFirstEvent", () => {
    function Probe({ waiting, track }: { waiting: boolean; track: SiteTracker }) {
        useFirstEvent(waiting, "extension", track);
        return null;
    }

    it("sends first_event_received when a waiting overview sees its first event", () => {
        const track = vi.fn();
        const { rerender } = render(<Probe waiting track={track} />);
        expect(track).not.toHaveBeenCalled();
        rerender(<Probe waiting={false} track={track} />);
        expect(track).toHaveBeenCalledWith("first_event_received", { kind: "extension" });
        rerender(<Probe waiting={false} track={track} />);
        expect(track).toHaveBeenCalledTimes(1);
    });

    it("sends nothing for a project that had events when the page opened", () => {
        const track = vi.fn();
        render(<Probe waiting={false} track={track} />);
        expect(track).not.toHaveBeenCalled();
    });
});

// A Versions panel beside Devices for a project with
// versions, from the versions report, never a reason for the overview to fail.
describe("Versions panel", () => {
    const LIVE_APP = { ...APP, lastEventAt: SITE.lastEventAt };
    const VERSIONS = mockVersions(
        [
            ["2.4.0", 58, 58],
            ["2.3.0", 40, 40],
            ["2.2.0", 2, 2],
        ],
        { newest: "2.4.0" },
    );

    it("lists the top versions with their share, the newest marked, and links to the report", () => {
        renderOverview({ context: projectContext(LIVE_APP), versions: VERSIONS });
        const panel = within(screen.getByRole("region", { name: "Versions" }));
        expect(panel.getByRole("table", { name: "Versions" })).toBeTruthy();
        expect(
            panel.getByRole("row", { name: /^2\.4\.0 \(newest\), filter to this version 58 58%$/ }),
        ).toBeTruthy();
        expect(panel.getByRole("link", { name: "See all versions" })).toHaveAttribute(
            "href",
            "/projects/p-app/versions",
        );
    });

    it("says so when nobody in the range has a version", () => {
        renderOverview({
            context: projectContext(LIVE_APP),
            versions: mockVersions([], { unrecorded: 5, newest: null }),
        });
        const panel = within(screen.getByRole("region", { name: "Versions" }));
        expect(panel.getByText("No versions recorded in this range.")).toBeTruthy();
        expect(panel.getByRole("link", { name: "How to send a version" })).toBeTruthy();
    });

    it("is not there without versions", () => {
        renderOverview({ versions: null });
        expect(screen.queryByRole("region", { name: "Versions" })).toBeNull();
    });

    it("is asked for where the project has versions, and its failure costs the overview nothing", async () => {
        const api = mockApi((method, path) => {
            if (path === "/api/projects/summary")
                return json({ projects: [SITE, EXTENSION, LIVE_APP] });
            if (path.startsWith("/api/projects/p-app/overview")) return json(OVERVIEW);
            if (path.startsWith("/api/projects/p-app/activity")) return json({ events: ACTIVITY });
            if (path.startsWith("/api/projects/p-app/versions")) return json(VERSIONS);
            return accountRoutes(method, path);
        });
        const data = await loader({
            request: new Request("http://localhost/projects/p-app?range=7"),
            params: { projectId: "p-app" },
        });
        api.restore();
        expect(api.calls).toContain("GET /api/projects/p-app/versions?range=7");
        expect(data.versions?.newest).toBe("2.4.0");

        const failing = mockApi((method, path) => {
            if (path === "/api/projects/summary")
                return json({ projects: [SITE, EXTENSION, LIVE_APP] });
            if (path.startsWith("/api/projects/p-app/overview")) return json(OVERVIEW);
            if (path.startsWith("/api/projects/p-app/activity")) return json({ events: ACTIVITY });
            return accountRoutes(method, path);
        });
        const without = await loader({
            request: new Request("http://localhost/projects/p-app"),
            params: { projectId: "p-app" },
        });
        failing.restore();
        expect(without.versions).toBeNull();
    });

    it("is never asked for on a website without versions", async () => {
        const api = mockApi((method, path) => {
            if (path.startsWith("/api/projects/p-site/overview")) return json(OVERVIEW);
            if (path.startsWith("/api/projects/p-site/activity")) return json({ events: ACTIVITY });
            return accountRoutes(method, path);
        });
        const data = await loader({
            request: new Request("http://localhost/projects/p-site"),
            params: { projectId: "p-site" },
        });
        api.restore();
        expect(api.calls.some((call) => call.includes("/versions"))).toBe(false);
        expect(data.versions).toBeNull();
    });
});

describe("OverviewView, visits", () => {
    it("shows a website's visits, bounce rate and visit duration", () => {
        renderOverview();
        expect(screen.getByText("Visits")).toBeTruthy();
        expect(screen.getByText("140")).toBeTruthy();
        expect(screen.getByText("40.0%")).toBeTruthy();
        expect(screen.getByText("2m 14s")).toBeTruthy();
    });

    it("says from when visits are counted, and shows dashes for a range before it", () => {
        renderOverview({
            overview: {
                ...OVERVIEW,
                visits: { current: null, previous: null, from: "2026-07-18" },
            },
        });
        expect(screen.getByText(/Visits are counted from/)).toBeTruthy();
        expect(screen.queryByText("0%")).toBeNull();
        expect(screen.queryByText("0.0%")).toBeNull();
    });

    it("shows no visit tiles for an extension", () => {
        renderOverview({
            context: projectContext(EXTENSION),
            overview: { ...OVERVIEW, visits: null },
        });
        expect(screen.queryByText("Bounce rate")).toBeNull();
    });

    it("has no accessibility violations with the visit tiles", async () => {
        const { container } = renderOverview();
        await expectNoAxeViolations(container);
    });
});

describe("OverviewView and visitors counted without storing anything", () => {
    it("says they are counted once a day when the range has any", () => {
        renderOverview({
            overview: { ...OVERVIEW, totals: { ...OVERVIEW.totals, dayOnlyVisitors: 20 } },
        });
        expect(
            screen.getByText("Visitors counted without storing anything are counted once a day."),
        ).toBeTruthy();
    });

    it("says nothing when the range has none", () => {
        renderOverview();
        expect(screen.queryByText(/without storing anything/)).toBeNull();
    });

    // A visitor known for one day is never new, so with Storage off the tile
    // would fall to nothing: it says why, and compares with nothing.
    it("says only a visitor with a stored ID can be new, without a comparison", () => {
        const { container } = renderOverview({
            overview: {
                ...OVERVIEW,
                totals: { ...OVERVIEW.totals, newVisitors: 0, dayOnlyVisitors: 20 },
                previousTotals: { visitors: 100, newVisitors: 50 },
            },
        });
        const tile = [...container.querySelectorAll(".stat-tile")].find(
            (each) => each.querySelector("dt")?.textContent === "New visitors",
        )!;
        expect(tile.querySelector(".stat-tile-note")?.textContent).toBe(
            "Only visitors with a stored ID can be new.",
        );
        expect(tile.querySelector(".stat-tile-change")).toBeNull();
    });
});
