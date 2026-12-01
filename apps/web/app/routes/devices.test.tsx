import { screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { expectNoAxeViolations } from "../lib/axe.ts";
import { mockBreakdown, mockGoalSeries } from "../lib/mocks/report.ts";
import { renderRoute } from "../lib/render.tsx";
import type { Scope } from "../lib/scope.ts";
import {
    accountRoutes,
    APP,
    EXTENSION,
    json,
    mockApi,
    NOW,
    projectContext,
    SITE,
} from "../lib/test-fixtures.ts";
import { DevicesView, loader, type DeviceView } from "./devices.tsx";

const SCOPE: Scope = {
    range: { kind: "preset", days: 7 },
    filters: [{ dimension: "country", value: "CA" }],
};
const BOUNDS = { first: "2026-09-01", today: NOW.slice(0, 10) };
const BROWSERS = mockBreakdown("browser", [
    ["Chrome", 70, 60],
    ["Safari", 30, 31],
]);
const SYSTEMS = mockBreakdown(
    "os",
    [
        ["macOS", 60, 50],
        ["iOS", 40, 40],
    ],
    { unrecorded: 12 },
);
const TYPES = mockBreakdown("device", [
    ["desktop", 60, 55],
    ["mobile", 40, 30],
]);

function view(view: DeviceView, breakdown = BROWSERS) {
    return renderRoute(
        <DevicesView
            context={projectContext()}
            scope={SCOPE}
            bounds={BOUNDS}
            view={view}
            breakdown={breakdown}
        />,
    );
}

describe("Devices loader", () => {
    it("asks for browsers by default", async () => {
        const api = mockApi((method, path) =>
            path.startsWith("/api/projects/p-site/breakdown")
                ? json(BROWSERS)
                : accountRoutes(method, path),
        );
        const data = await loader({
            request: new Request("http://localhost/projects/p-site/devices"),
            params: { projectId: "p-site" },
        });
        api.restore();

        expect(data.view).toBe("browser");
        expect(api.calls).toContain(
            "GET /api/projects/p-site/breakdown?dimension=browser&range=30",
        );
    });

    it("asks for the view chosen, and ignores one it does not offer", async () => {
        const api = mockApi((method, path) =>
            path.startsWith("/api/projects/p-site/breakdown")
                ? json(SYSTEMS)
                : accountRoutes(method, path),
        );
        const os = await loader({
            request: new Request("http://localhost/projects/p-site/devices?view=os&range=7"),
            params: { projectId: "p-site" },
        });
        const other = await loader({
            request: new Request("http://localhost/projects/p-site/devices?view=screen"),
            params: { projectId: "p-site" },
        });
        api.restore();

        expect(os.view).toBe("os");
        expect(api.calls).toContain("GET /api/projects/p-site/breakdown?dimension=os&range=7");
        expect(other.view).toBe("browser");
    });
});

describe("DevicesView", () => {
    it("offers each report as a tab that keeps the range and filters, and marks the one open", () => {
        view("os", SYSTEMS);
        const tabs = within(screen.getByRole("navigation", { name: "Device reports" }));
        expect(tabs.getAllByRole("link").map((link) => link.textContent)).toEqual([
            "Browser",
            "Operating system",
            "Device type",
        ]);
        expect(tabs.getByRole("link", { name: "Operating system" })).toHaveAttribute(
            "aria-current",
            "page",
        );
        expect(tabs.getByRole("link", { name: "Browser" })).toHaveAttribute(
            "href",
            "/projects/p-site/devices?range=7&filter=country%3ACA",
        );
        expect(tabs.getByRole("link", { name: "Device type" })).toHaveAttribute(
            "href",
            "/projects/p-site/devices?range=7&filter=country%3ACA&view=device",
        );
    });

    it("links each row to its filter, keeping the view open", () => {
        view("os", SYSTEMS);
        expect(screen.getByRole("link", { name: /^macOS/ })).toHaveAttribute(
            "href",
            "/projects/p-site/devices?range=7&filter=country%3ACA&filter=os%3AmacOS&view=os",
        );
    });

    it("capitalises device types", () => {
        view("device", TYPES);
        expect(screen.getByRole("link", { name: /^Desktop/ })).toBeTruthy();
    });

    it("says how many visitors have no device recorded", () => {
        view("os", SYSTEMS);
        expect(screen.getByText(/12 visitors in this range have no device recorded/)).toBeTruthy();
    });

    it("has no accessibility violations", async () => {
        const { container } = view("browser");
        await expectNoAxeViolations(container);
    });
});

// A native app runs in no browser, so an App project opens on its systems,
// and says why a user has no browser rather than blaming the past or a server.
describe("Devices for an App project", () => {
    it("asks for operating systems by default", async () => {
        const api = mockApi((method, path) =>
            path === "/api/projects/summary"
                ? json({ projects: [SITE, EXTENSION, APP] })
                : path.startsWith("/api/projects/p-app/breakdown")
                  ? json(SYSTEMS)
                  : accountRoutes(method, path),
        );
        const data = await loader({
            request: new Request("http://localhost/projects/p-app/devices"),
            params: { projectId: "p-app" },
        });
        api.restore();

        expect(data.view).toBe("os");
        expect(api.calls).toContain("GET /api/projects/p-app/breakdown?dimension=os&range=30");
    });

    function appView(view: DeviceView, breakdown: typeof BROWSERS, browsers = true) {
        return renderRoute(
            <DevicesView
                context={projectContext({ ...APP, lastEventAt: SITE.lastEventAt })}
                scope={SCOPE}
                bounds={BOUNDS}
                view={view}
                breakdown={breakdown}
                browsers={browsers}
            />,
        );
    }

    function appLoader(url: string, browserRows: [string, number, number][]) {
        const api = mockApi((method, path) =>
            path === "/api/projects/summary"
                ? json({ projects: [SITE, EXTENSION, APP] })
                : path.startsWith("/api/projects/p-app/breakdown?dimension=browser")
                  ? json(mockBreakdown("browser", browserRows))
                  : path.startsWith("/api/projects/p-app/breakdown")
                    ? json(SYSTEMS)
                    : accountRoutes(method, path),
        );
        return { api, data: loader({ request: new Request(url), params: { projectId: "p-app" } }) };
    }

    // A Browser tab with nothing in it is a dead end: an App project whose
    // users all run a native app offers none.
    it("finds out whether anyone used a browser, and offers no Browser tab when nobody did", async () => {
        const empty = appLoader("http://localhost/projects/p-app/devices", []);
        const none = await empty.data;
        empty.api.restore();
        expect(empty.api.calls).toContain(
            "GET /api/projects/p-app/breakdown?dimension=browser&range=30",
        );
        expect(none.browsers).toBe(false);

        const tauri = appLoader("http://localhost/projects/p-app/devices?view=device", [
            ["Edge", 4, 3],
        ]);
        expect((await tauri.data).browsers).toBe(true);
        tauri.api.restore();
    });

    it("shows the Browser tab only when someone used a browser", () => {
        const { unmount } = appView("os", SYSTEMS, false);
        const tabs = () =>
            within(screen.getByRole("navigation", { name: "Device reports" }))
                .getAllByRole("link")
                .map((link) => link.textContent);
        expect(tabs()).toEqual(["Operating system", "Device type"]);
        unmount();
        appView("os", SYSTEMS, true);
        expect(tabs()).toEqual(["Browser", "Operating system", "Device type"]);
    });

    it("asks a website nothing extra", async () => {
        const api = mockApi((method, path) =>
            path.startsWith("/api/projects/p-site/breakdown")
                ? json(SYSTEMS)
                : accountRoutes(method, path),
        );
        const data = await loader({
            request: new Request("http://localhost/projects/p-site/devices?view=os"),
            params: { projectId: "p-site" },
        });
        api.restore();
        expect(api.calls.filter((call) => call.includes("/breakdown"))).toEqual([
            "GET /api/projects/p-site/breakdown?dimension=os&range=30",
        ]);
        expect(data.browsers).toBe(true);
    });

    it("leaves the default view out of its links, and names the browser view", () => {
        appView("os", SYSTEMS);
        const tabs = within(screen.getByRole("navigation", { name: "Device reports" }));
        expect(tabs.getByRole("link", { name: "Operating system" })).toHaveAttribute(
            "href",
            "/projects/p-app/devices?range=7&filter=country%3ACA",
        );
        expect(tabs.getByRole("link", { name: "Browser" })).toHaveAttribute(
            "href",
            "/projects/p-app/devices?range=7&filter=country%3ACA&view=browser",
        );
    });

    it("says a user with no browser is using a native app", () => {
        appView("browser", mockBreakdown("browser", [["Chrome", 5, 4]], { unrecorded: 30 }));
        expect(
            screen.getByText(
                "30 users in this range have no browser recorded: a native app runs in no browser, and a server sends none.",
            ),
        ).toBeTruthy();
    });

    it("says a user with no system declared none", () => {
        appView("os", SYSTEMS);
        expect(
            screen.getByText(
                "12 users in this range have no device recorded: their app declared none, they came before it was, or were sent from a server.",
            ),
        ).toBeTruthy();
    });
});

describe("Devices with a goal", () => {
    const GOAL = {
        id: "g1",
        name: "Clicked",
        kind: "event" as const,
        eventName: "click",
        propertyKey: null,
        propertyValue: null,
        path: null,
        filling: false,
    };
    const WITH_GOAL = {
        ...BROWSERS,
        goal: "g1",
        goalFrom: null,
        rows: BROWSERS.rows.map((row, index) => ({
            ...row,
            completions: 10 - index,
            conversions: 5 - index,
            conversionRate: index === 0 ? 0.25 : null,
        })),
    };

    it("puts its tabs and the goal picker in one row", () => {
        renderRoute(
            <DevicesView
                context={projectContext()}
                scope={SCOPE}
                bounds={BOUNDS}
                view="browser"
                breakdown={WITH_GOAL}
                goals={[GOAL]}
                goal="g1"
            />,
        );
        const rows = document.querySelectorAll(".filter-row");
        expect(rows).toHaveLength(1);
        expect(rows[0]!.querySelector("nav[aria-label='Device reports']")).toBeTruthy();
        expect(rows[0]!.querySelector("select[name='goal']")).toBeTruthy();
    });

    it("asks the API for the goal, and the goals to choose from", async () => {
        const api = mockApi((method, path) =>
            path.startsWith("/api/projects/p-site/breakdown")
                ? json(WITH_GOAL)
                : path === "/api/projects/p-site/goals"
                  ? json({ goals: [GOAL] })
                  : accountRoutes(method, path),
        );
        const data = await loader({
            request: new Request("http://localhost/projects/p-site/devices?goal=g1"),
            params: { projectId: "p-site" },
        });
        api.restore();
        expect(api.calls).toContain(
            "GET /api/projects/p-site/breakdown?dimension=browser&range=30&goal=g1",
        );
        expect(data.goals).toEqual([GOAL]);
    });

    it("still loads when the goals cannot be read", async () => {
        const api = mockApi((method, path) =>
            path.startsWith("/api/projects/p-site/breakdown")
                ? json(BROWSERS)
                : accountRoutes(method, path),
        );
        const data = await loader({
            request: new Request("http://localhost/projects/p-site/devices"),
            params: { projectId: "p-site" },
        });
        api.restore();
        expect(data.goals).toEqual([]);
    });

    it("shows the goal's conversions and rate, and keeps the goal in every link", () => {
        renderRoute(
            <DevicesView
                context={projectContext()}
                scope={SCOPE}
                bounds={BOUNDS}
                view="browser"
                breakdown={WITH_GOAL}
                goals={[GOAL]}
                goal="g1"
            />,
        );
        const table = within(screen.getByRole("grid", { name: "Browsers" }));
        expect(table.getByRole("columnheader", { name: "Conversions" })).toBeTruthy();
        expect(table.getByRole("columnheader", { name: "Conversion rate" })).toBeTruthy();
        expect(table.getByText("25.0%")).toBeTruthy();
        const tabs = within(screen.getByRole("navigation", { name: "Device reports" }));
        expect(tabs.getByRole("link", { name: "Operating system" })).toHaveAttribute(
            "href",
            "/projects/p-site/devices?range=7&filter=country%3ACA&view=os&goal=g1",
        );
        expect(document.querySelector<HTMLSelectElement>('select[name="goal"]')!).toHaveValue("g1");
    });
});

// A goal with revenue adds its column.
describe("Devices with a revenue goal", () => {
    const PURCHASE = {
        id: "g4",
        name: "Purchase",
        kind: "event" as const,
        eventName: "checkout_completed",
        propertyKey: null,
        propertyValue: null,
        path: null,
        revenueKey: "amount",
        revenueCurrency: "EUR",
        filling: false,
    };
    const WITH_REVENUE = {
        ...BROWSERS,
        goal: "g4",
        goalFrom: null,
        rows: BROWSERS.rows.map((row, index) => ({
            ...row,
            completions: 10,
            conversions: 10 - index * 8,
            conversionRate: 0.1,
            revenue: index === 0 ? 980 : null,
        })),
    };

    it("shows each row's revenue in the goal's currency, and a named dash under 5 conversions", () => {
        renderRoute(
            <DevicesView
                context={projectContext()}
                scope={SCOPE}
                bounds={BOUNDS}
                view="browser"
                breakdown={WITH_REVENUE}
                goals={[PURCHASE]}
                goal="g4"
            />,
        );
        const table = within(screen.getByRole("grid", { name: "Browsers" }));
        expect(table.getByRole("columnheader", { name: "Revenue" })).toBeTruthy();
        expect(table.getByText("€980.00")).toBeTruthy();
        expect(table.getAllByText("Fewer than 5 conversions").length).toBeGreaterThan(0);
    });
});

describe("Devices with a goal that is gone", () => {
    it("opens without it rather than failing, as a bookmark kept after the goal was deleted would", async () => {
        const api = mockApi((method, path) =>
            path.startsWith("/api/projects/p-site/breakdown")
                ? path.includes("goal=")
                    ? json({ error: "No such goal" }, 404)
                    : json(BROWSERS)
                : path === "/api/projects/p-site/goals"
                  ? json({ goals: [] })
                  : accountRoutes(method, path),
        );
        const data = await loader({
            request: new Request("http://localhost/projects/p-site/devices?goal=gone"),
            params: { projectId: "p-site" },
        });
        api.restore();
        expect(data.goal).toBeNull();
        expect(api.calls).toContain(
            "GET /api/projects/p-site/breakdown?dimension=browser&range=30",
        );
    });
});

describe("Devices' download", () => {
    it("downloads the open tab with the same range, filters and goal", () => {
        const withGoal = { ...BROWSERS, goal: "g1", goalFrom: null };
        renderRoute(
            <DevicesView
                context={projectContext()}
                scope={SCOPE}
                bounds={BOUNDS}
                view="os"
                breakdown={withGoal}
                goals={[]}
                goal="g1"
            />,
        );
        expect(screen.getByRole("link", { name: "Download CSV" })).toHaveAttribute(
            "href",
            "/projects/p-site/devices.csv?range=7&filter=country%3ACA&view=os&goal=g1",
        );
    });
});

// With a goal chosen, the trend charts it: its conversion rate by default, or
// its conversions, chosen in the address so a reload or a link keeps it.
describe("Devices' chart with a goal", () => {
    const GOAL = {
        id: "g1",
        name: "Clicked",
        kind: "event" as const,
        eventName: "click",
        propertyKey: null,
        propertyValue: null,
        path: null,
        filling: false,
    };
    const CHARTED = {
        ...BROWSERS,
        goal: "g1",
        goalFrom: null,
        goalSeries: mockGoalSeries(BROWSERS.series.lines),
    };
    const render = (goalChart?: "rate" | "conversions") =>
        renderRoute(
            <DevicesView
                context={projectContext()}
                scope={SCOPE}
                bounds={BOUNDS}
                view="browser"
                breakdown={CHARTED}
                goals={[GOAL]}
                goal="g1"
                goalChart={goalChart}
            />,
        );

    it("draws the goal's conversion rate, and offers its conversions", () => {
        render();
        expect(
            screen.getByRole("heading", { name: "Conversion rate to Clicked by browser" }),
        ).toBeTruthy();
        const toggle = within(screen.getByRole("navigation", { name: "Goal chart" }));
        expect(toggle.getByRole("link", { name: "Conversion rate" })).toHaveAttribute(
            "aria-current",
            "page",
        );
        expect(toggle.getByRole("link", { name: "Conversions" })).toHaveAttribute(
            "href",
            "/projects/p-site/devices?range=7&filter=country%3ACA&goal=g1&chart=conversions",
        );
    });

    it("draws the goal's conversions when chosen, and keeps the choice in every link", () => {
        render("conversions");
        expect(
            screen.getByRole("heading", { name: "Conversions to Clicked by browser" }),
        ).toBeTruthy();
        expect(
            within(screen.getByRole("navigation", { name: "Goal chart" })).getByRole("link", {
                name: "Conversions",
            }),
        ).toHaveAttribute("aria-current", "page");
        expect(
            within(screen.getByRole("navigation", { name: "Device reports" })).getByRole("link", {
                name: "Operating system",
            }),
        ).toHaveAttribute(
            "href",
            "/projects/p-site/devices?range=7&filter=country%3ACA&view=os&goal=g1&chart=conversions",
        );
    });

    it("draws users, with no toggle, when no goal is chosen", () => {
        renderRoute(
            <DevicesView
                context={projectContext()}
                scope={SCOPE}
                bounds={BOUNDS}
                view="browser"
                breakdown={BROWSERS}
            />,
        );
        expect(screen.queryByRole("navigation", { name: "Goal chart" })).toBeNull();
        expect(screen.getByRole("heading", { name: "Visitors by browser" })).toBeTruthy();
    });

    it("reads the choice from the address, and the rate for anything else", async () => {
        const api = mockApi((method, path) =>
            path.startsWith("/api/projects/p-site/breakdown")
                ? json(CHARTED)
                : path === "/api/projects/p-site/goals"
                  ? json({ goals: [GOAL] })
                  : accountRoutes(method, path),
        );
        const chosen = await loader({
            request: new Request(
                "http://localhost/projects/p-site/devices?goal=g1&chart=conversions",
            ),
            params: { projectId: "p-site" },
        });
        const other = await loader({
            request: new Request("http://localhost/projects/p-site/devices?goal=g1&chart=pie"),
            params: { projectId: "p-site" },
        });
        api.restore();
        expect(chosen.goalChart).toBe("conversions");
        expect(other.goalChart).toBe("rate");
    });
});
