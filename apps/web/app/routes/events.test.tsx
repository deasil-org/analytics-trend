import { screen, within } from "@testing-library/react";
import { userEvent } from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import type { ActivityRow } from "../components/activity-table.tsx";
import { expectNoAxeViolations } from "../lib/axe.ts";
import { renderRoute } from "../lib/render.tsx";
import type { Scope } from "../lib/scope.ts";
import {
    EXTENSION,
    NOW,
    SITE,
    accountRoutes,
    json,
    mockApi,
    projectContext,
} from "../lib/test-fixtures.ts";
import { EventsView, loader, type EventCounts } from "./events.tsx";

const day = (i: number) => `2026-09-${String(i + 1).padStart(2, "0")}`;
const EVENTS: EventCounts = {
    scope: {
        from: "2026-08-23",
        to: "2026-09-21",
        previous: { from: "2026-07-24", to: "2026-08-22" },
        filters: [],
    },
    rows: [
        { name: "page_view", count: 240, previous: 200 },
        { name: "affiliate_click", count: 60, previous: 0 },
    ],
    rest: { rows: 0, count: 0 },
    total: 300,
    series: {
        bucket: "day",
        lines: [
            {
                value: "page_view",
                points: [100, 140].map((value, i) => ({ label: day(i), value })),
            },
            {
                value: "affiliate_click",
                points: [0, 60].map((value, i) => ({ label: day(i), value })),
            },
        ],
    },
    eventsFrom: null,
};

const ACTIVITY: ActivityRow[] = [
    {
        id: "1",
        name: "page_view",
        ts: "2026-09-21T11:57:00.000Z",
        props: { path: "/rooms/kitchen" },
        country: "CA",
        client: "web",
        visitor: "4088a04c",
    },
];

const THIRTY: Scope = { range: { kind: "preset", days: 30 }, filters: [] };
const BOUNDS = { first: "2026-09-01", today: NOW.slice(0, 10) };

function renderEvents(overrides: Partial<Parameters<typeof EventsView>[0]> = {}) {
    return renderRoute(
        <EventsView
            context={projectContext(SITE)}
            scope={THIRTY}
            bounds={BOUNDS}
            events={EVENTS}
            activity={ACTIVITY}
            {...overrides}
        />,
    );
}

function table() {
    return within(screen.getByRole("grid", { name: "Every event" }));
}

describe("EventsView", () => {
    it("lists every event name as a row header, in monospace", () => {
        renderEvents();

        // Event names are identifiers a customer typed into their own code, and a
        // stray character is what makes two near-identical rows appear.
        const row = table().getByRole("rowheader", { name: "page_view" });
        expect(row.querySelector(".identifier")).toBeTruthy();
        expect(table().getByRole("rowheader", { name: "affiliate_click" })).toBeTruthy();
    });

    it("shows each event's count, its share of the total and its change", () => {
        renderEvents();

        const [pageView, click] = table().getAllByRole("row").slice(1);
        expect(pageView!.textContent).toContain("240");
        expect(pageView!.textContent).toContain("80%");
        expect(pageView!.textContent).toContain("up 20% on the previous 30 days");
        expect(click!.textContent).toContain("New");
        expect(table().getByRole("columnheader", { name: "vs previous 30 days" })).toBeTruthy();
    });

    it("draws the busiest events over time", () => {
        renderEvents();

        const legend = screen.getByRole("list", { name: "Busiest events legend" });
        expect(legend.textContent).toBe("page_viewaffiliate_click");
    });

    it("says no events can be counted for a filtered range wholly before the raw window", () => {
        renderEvents({
            scope: {
                range: { kind: "custom", from: "2026-03-01", to: "2026-03-31" },
                filters: [{ dimension: "country", value: "CA" }],
            },
            events: {
                ...EVENTS,
                scope: { ...EVENTS.scope, to: "2026-03-31" },
                rows: [],
                total: 0,
                series: { bucket: "day", lines: [] },
                eventsFrom: "2026-06-24",
            },
        });
        expect(
            screen.getByText(
                /Under a filter, events are kept for 90 days, so none can be counted for this range/,
            ),
        ).toBeTruthy();
        expect(screen.queryByText(/Counted from/)).toBeNull();
    });

    it("does not say filtered counts are hourly, since they are read live", () => {
        renderEvents({
            scope: { ...THIRTY, filters: [{ dimension: "country", value: "CA" }] },
            events: { ...EVENTS, rows: [], total: 0, series: { bucket: "day", lines: [] } },
        });
        expect(screen.queryByText(/counted every hour/)).toBeNull();
    });

    it("says from when events count under a filter that reaches past the raw window", () => {
        renderEvents({
            scope: {
                range: { kind: "preset", days: 365 },
                filters: [{ dimension: "country", value: "CA" }],
            },
            events: { ...EVENTS, eventsFrom: "2026-06-24" },
        });
        expect(
            screen.getByText(/Counted from Jun 24: under a filter, events are kept for 90 days/),
        ).toBeTruthy();
    });

    it("says that the latest events are every visitor's when filters are set", () => {
        renderEvents({ scope: { ...THIRTY, filters: [{ dimension: "country", value: "CA" }] } });
        const latest = within(screen.getByRole("region", { name: /latest events/i }));
        expect(
            latest.getByText("Every visitor's latest events: filters do not apply here."),
        ).toBeTruthy();
    });

    it("lists the latest raw events with their properties", () => {
        renderEvents();

        const latest = within(screen.getByRole("region", { name: /latest events/i }));
        expect(latest.getByText("path: /rooms/kitchen")).toBeTruthy();
    });

    // The latest 50, 15 a page.
    it("shows the latest events 15 a page", async () => {
        const fifty = Array.from({ length: 50 }, (_, i) => ({ ...ACTIVITY[0]!, id: `e${i}` }));
        renderEvents({ activity: fifty });
        const latest = within(screen.getByRole("region", { name: /latest events/i }));
        // A header row and 15 events.
        expect(latest.getAllByRole("row")).toHaveLength(16);
        expect(latest.getByText("Page 1 of 4")).toBeTruthy();
        await userEvent.click(latest.getByRole("button", { name: "Next page" }));
        expect(latest.getByText("Page 2 of 4")).toBeTruthy();
        expect(latest.queryByRole("link", { name: /Show all|Show 10/ })).toBeNull();
    });

    it("shows no pages when every event fits on one", () => {
        renderEvents({ activity: ACTIVITY });
        expect(screen.queryByRole("navigation", { name: /Pages of/ })).toBeNull();
    });

    it("points a project with no events at its setup", () => {
        renderEvents({
            context: projectContext(EXTENSION),
            events: { ...EVENTS, rows: [], total: 0, series: { bucket: "day", lines: [] } },
            activity: [],
        });

        expect(screen.getByRole("link", { name: /finish setup/i })).toHaveAttribute(
            "href",
            "/projects/p-ext/setup",
        );
        expect(screen.queryByRole("grid")).toBeNull();
    });

    it("has no accessibility violations, populated or empty", async () => {
        const populated = renderEvents();
        await expectNoAxeViolations(populated.container);
        populated.unmount();

        const empty = renderEvents({
            context: projectContext(EXTENSION),
            events: { ...EVENTS, rows: [], total: 0, series: { bucket: "day", lines: [] } },
            activity: [],
        });
        await expectNoAxeViolations(empty.container);
    });
});

describe("Events loader", () => {
    it("asks the API for the scope", async () => {
        const api = mockApi((method, path) => {
            if (path.startsWith("/api/projects/p-site/events")) return json(EVENTS);
            if (path.startsWith("/api/projects/p-site/activity")) return json({ events: ACTIVITY });
            return accountRoutes(method, path);
        });
        await loader({
            request: new Request(
                "http://localhost/projects/p-site/events?range=7&filter=browser%3AChrome",
            ),
            params: { projectId: "p-site" },
        });
        api.restore();

        expect(api.calls).toContain(
            "GET /api/projects/p-site/events?range=7&filter=browser%3AChrome",
        );
        expect(api.calls).toContain("GET /api/projects/p-site/activity?limit=50");
    });
});

describe("the activity table", () => {
    it("gives each event's full time in the account's zone", () => {
        const base = projectContext(SITE);
        const context = {
            ...base,
            me: { ...base.me, account: { ...base.me.account, timeZone: "America/Toronto" } },
        };
        const { container } = renderEvents({ context });
        expect(container.querySelector("time")?.getAttribute("title")).toBe(
            "Sep 21, 2026, 7:57 AM EDT",
        );
    });
});

describe("Events' download", () => {
    it("downloads every event with the scope", () => {
        renderEvents();
        expect(screen.getByRole("link", { name: "Download CSV" })).toHaveAttribute(
            "href",
            expect.stringMatching(/^\/projects\/p-site\/events\.csv/),
        );
    });
});
