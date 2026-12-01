import { screen, within } from "@testing-library/react";
import { userEvent } from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { expectNoAxeViolations } from "../lib/axe.ts";
import type { Goal } from "../lib/goals.ts";
import { mockGoalSeries } from "../lib/mocks/report.ts";
import { renderRoute } from "../lib/render.tsx";
import type { Scope } from "../lib/scope.ts";
import {
    accountRoutes,
    asRole,
    json,
    mockApi,
    NOW,
    projectContext,
    SITE,
} from "../lib/test-fixtures.ts";
import { loader, SourcesView, type SourcesReport } from "./sources.tsx";

const CLICKED: Goal = {
    id: "g1",
    name: "Clicked",
    kind: "event",
    eventName: "affiliate_click",
    propertyKey: null,
    propertyValue: null,
    path: null,
    filling: false,
};
const SIGNED: Goal = {
    id: "g2",
    name: "Signed up",
    kind: "event",
    eventName: "signup",
    propertyKey: null,
    propertyValue: null,
    path: null,
    filling: false,
};

const REPORT: SourcesReport = {
    scope: {
        from: "2026-08-23",
        to: "2026-09-21",
        previous: { from: "2026-07-24", to: "2026-08-22" },
        filters: [],
    },
    goalFrom: null,
    dimension: "channel",
    goal: "g1",
    rows: [
        {
            value: "Social",
            visitors: 120,
            newVisitors: 90,
            visitorDays: 150,
            previous: 100,
            completions: 30,
            conversions: 18,
            conversionRate: 0.12,
        },
        {
            value: "(direct)",
            visitors: 40,
            newVisitors: 10,
            visitorDays: 60,
            previous: 40,
            completions: 0,
            conversions: 0,
            conversionRate: 0,
        },
        {
            value: "(not set)",
            visitors: 8,
            newVisitors: 8,
            visitorDays: 8,
            previous: 0,
            completions: 0,
            conversions: 0,
            conversionRate: null,
        },
    ],
    total: 160,
    series: {
        bucket: "day",
        lines: [
            {
                value: "Social",
                points: [5, 7].map((value, i) => ({ label: `2026-09-2${i}`, value })),
            },
            {
                value: "(direct)",
                points: [2, 1].map((value, i) => ({ label: `2026-09-2${i}`, value })),
            },
        ],
    },
};

const NO_GOAL: SourcesReport = {
    ...REPORT,
    goal: null,
    rows: REPORT.rows.map((row) => ({
        ...row,
        completions: null,
        conversions: null,
        conversionRate: null,
    })),
};

const THIRTY: Scope = { range: { kind: "preset", days: 30 }, filters: [] };
const BOUNDS = { first: "2026-09-01", today: NOW.slice(0, 10) };

function renderSources(
    report: SourcesReport = REPORT,
    scope: Scope = THIRTY,
    goals: Goal[] = [CLICKED, SIGNED],
    role: "read" | "admin" = "admin",
) {
    return renderRoute(
        <SourcesView
            context={asRole(projectContext(SITE), role)}
            scope={scope}
            bounds={BOUNDS}
            report={report}
            goals={goals}
        />,
    );
}

function table() {
    return within(screen.getByRole("table"));
}

describe("SourcesView", () => {
    it("lists each value with visitors, new visitors, the goal's conversions and its rate", () => {
        renderSources();

        const social = within(table().getByRole("row", { name: /^Social/ }));
        expect(social.getByText("120")).toBeTruthy();
        expect(social.getByText("90")).toBeTruthy();
        expect(social.getByText("18")).toBeTruthy();
        expect(social.getByText("12.0%")).toBeTruthy();
    });

    it("shows a dash, not zero, where a rate cannot be computed", () => {
        renderSources();
        const notSet = within(table().getByRole("row", { name: /\(not set\)/ }));
        expect(notSet.getByText("—")).toBeTruthy();
    });

    it("names the goal in the definition of the conversion rate", () => {
        renderSources();
        expect(table().getByRole("columnheader", { name: "Conversions" })).toBeTruthy();
        const rate = table().getByRole("columnheader", { name: /conversion rate/i });
        const definition = document.getElementById(rate.getAttribute("aria-describedby") ?? "");
        expect(definition?.textContent).toMatch(/share of daily visits in which Clicked happened/i);
    });

    it("shows no conversion columns until a goal is chosen", () => {
        renderSources(NO_GOAL);
        expect(table().queryByRole("columnheader", { name: "Conversions" })).toBeNull();
    });

    it("explains (direct) and (not set) rather than leaving them as puzzles", () => {
        renderSources();
        expect(screen.getByText(/typed, bookmarked/i)).toBeTruthy();
        expect(screen.getByText(/before sources were recorded/i)).toBeTruthy();
    });

    it("shows each value's share of the range's visitors and its change", () => {
        renderSources(NO_GOAL);
        const social = within(table().getByRole("row", { name: /^Social/ }));
        expect(social.getByText("75%")).toBeTruthy();
        expect(social.getByText(/up 20% on the previous 30 days/)).toBeTruthy();
        const notSet = within(table().getByRole("row", { name: /\(not set\)/ }));
        expect(notSet.getByText(/New/)).toBeTruthy();
    });

    it("shows no change without a previous period", () => {
        renderSources({
            ...NO_GOAL,
            scope: { ...NO_GOAL.scope, previous: null },
            rows: NO_GOAL.rows.map((row) => ({ ...row, previous: null })),
        });
        expect(table().queryByRole("columnheader", { name: /^vs / })).toBeNull();
    });

    it("keys each row drawn in the trend to its colour", () => {
        renderSources(NO_GOAL);
        expect(
            table()
                .getByRole("row", { name: /^Social/ })
                .querySelector(".chart-swatch.chart-color-1"),
        ).toBeTruthy();
        expect(
            table()
                .getByRole("row", { name: /\(not set\)/ })
                .querySelector(".chart-swatch"),
        ).toBeNull();
    });

    it("keeps its notes inside the table's card, in plain words", () => {
        renderSources(NO_GOAL);
        const card = within(screen.getByRole("region", { name: "Channels" }));
        expect(card.getByText(/before sources were recorded/)).toBeTruthy();
        expect(screen.queryByText(/SDK 0\.2\.0/)).toBeNull();
    });

    it("switches grouping with links that keep the range, the filters and the goal", () => {
        renderSources(REPORT, {
            range: { kind: "preset", days: 7 },
            filters: [{ dimension: "country", value: "CA" }],
        });
        const tabs = within(screen.getByRole("navigation", { name: "Group by" }));
        expect(tabs.getByRole("link", { name: "Channel" })).toHaveAttribute("aria-current", "page");
        expect(tabs.getByRole("link", { name: "Source" })).toHaveAttribute(
            "href",
            "/projects/p-site/sources?range=7&filter=country%3ACA&dimension=source&goal=g1",
        );
    });

    it("says, grouped by a tag, that (not set) is a link without that tag", () => {
        renderSources({ ...REPORT, dimension: "medium" });
        expect(screen.getByText(/means the link had no utm_medium tag/)).toBeTruthy();
        expect(screen.queryByText(/means the source is unknown/)).toBeNull();
    });

    // 15 rows a page.
    it("shows a long grouping a page at a time", async () => {
        const rows = Array.from({ length: 20 }, (_, index) => ({
            ...REPORT.rows[0]!,
            value: `Campaign ${index + 1}`,
            visitors: 100 - index,
        }));
        renderSources({ ...REPORT, dimension: "campaign", rows });
        const body = () => screen.getByRole("table").querySelectorAll("tbody tr");
        expect(body()).toHaveLength(15);
        await userEvent.click(screen.getByRole("button", { name: "Next page" }));
        expect(body()).toHaveLength(5);
        expect(screen.getByText("Page 2 of 2")).toBeTruthy();
    });

    it("groups by every tag of a campaign link, in the order a link is built", () => {
        renderSources(REPORT);
        const tabs = within(screen.getByRole("navigation", { name: "Group by" }));
        expect(tabs.getAllByRole("link").map((link) => link.textContent)).toEqual([
            "Channel",
            "Source",
            "Medium",
            "Campaign",
            "Content",
            "Term",
        ]);
    });

    it("offers the project's goals, with the current one chosen, keeping the range and filters", () => {
        renderSources(REPORT, {
            range: { kind: "preset", days: 7 },
            filters: [{ dimension: "country", value: "CA" }],
        });
        const picker = document.querySelector<HTMLSelectElement>('select[name="goal"]')!;
        // No goal is the empty entry, which sends nothing.
        expect(
            [...picker.options]
                .filter((option) => option.textContent?.trim())
                .map((option) => option.textContent),
        ).toEqual(["No goal", "Clicked", "Signed up"]);
        expect(picker).toHaveValue("g1");
        const hidden = [
            ...picker.closest("form")!.querySelectorAll<HTMLInputElement>("input[type=hidden]"),
        ].map((input) => `${input.name}=${input.value}`);
        expect(hidden).toEqual(["range=7", "filter=country:CA"]);
    });

    it("says there are no goals yet, with a way to create one for those who may", () => {
        const { unmount } = renderSources(NO_GOAL, THIRTY, []);
        expect(screen.getByRole("link", { name: "Create one" })).toHaveAttribute(
            "href",
            "/projects/p-site/goals",
        );
        unmount();
        renderSources(NO_GOAL, THIRTY, [], "read");
        expect(screen.getByText("No goals yet")).toBeTruthy();
        expect(screen.queryByRole("link", { name: "Create one" })).toBeNull();
    });

    it("offers every range, keeping the goal", () => {
        renderSources();
        const ranges = within(screen.getByRole("navigation", { name: "Date range" }));
        expect(ranges.getByRole("link", { name: "All time" })).toHaveAttribute(
            "href",
            "/projects/p-site/sources?range=all&goal=g1",
        );
    });

    it("links each value to the Sources report filtered to it", () => {
        renderSources();
        expect(
            screen.getByRole("link", { name: "Social, filter to this channel" }),
        ).toHaveAttribute("href", "/projects/p-site/sources?filter=channel%3ASocial&goal=g1");
    });

    it("says the goal cannot be counted for a filtered range wholly before the raw window", () => {
        renderSources(
            { ...REPORT, scope: { ...REPORT.scope, to: "2026-03-31" }, goalFrom: "2026-06-24" },
            {
                range: { kind: "custom", from: "2026-03-01", to: "2026-03-31" },
                filters: [{ dimension: "os", value: "iOS" }],
            },
        );
        expect(
            screen.getByText(
                /Under a filter, events are kept for 90 days, so Clicked cannot be counted for this range/,
            ),
        ).toBeTruthy();
    });

    it("says from when conversions count under a filter that reaches past the raw window", () => {
        renderSources(
            { ...REPORT, goalFrom: "2026-06-24" },
            { range: { kind: "all" }, filters: [{ dimension: "os", value: "iOS" }] },
        );
        expect(
            screen.getByText(
                /Conversions count from Jun 24: under a filter, events are kept for 90 days/,
            ),
        ).toBeTruthy();
    });

    it("says so when the range has no visitors", () => {
        renderSources({ ...REPORT, rows: [], series: { bucket: "day", lines: [] } });
        expect(screen.getByText(/no visitors in this range yet/i)).toBeTruthy();
    });

    it("has no accessibility violations", async () => {
        const { container } = renderSources();
        await expectNoAxeViolations(container);
    });
});

describe("sources loader", () => {
    it("asks the API for the chosen range, grouping and goal, and for the goals", async () => {
        const api = mockApi((method, path) => {
            if (path.startsWith("/api/projects/p-site/sources")) return json(REPORT);
            if (path === "/api/projects/p-site/goals") return json({ goals: [CLICKED] });
            return accountRoutes(method, path);
        });

        const data = await loader({
            request: new Request(
                "http://localhost/projects/p-site/sources?range=all&dimension=source&goal=g1",
            ),
            params: { projectId: "p-site" },
        });
        api.restore();

        expect(data.scope.range).toEqual({ kind: "all" });
        expect(data.goals).toEqual([CLICKED]);
        expect(api.calls).toContain(
            "GET /api/projects/p-site/sources?range=all&dimension=source&goal=g1",
        );
    });

    it("defaults to thirty days grouped by channel, with no goal", async () => {
        const api = mockApi((method, path) => {
            if (path.startsWith("/api/projects/p-site/sources")) return json(NO_GOAL);
            if (path === "/api/projects/p-site/goals") return json({ goals: [] });
            return accountRoutes(method, path);
        });
        await loader({
            request: new Request("http://localhost/projects/p-site/sources?dimension=browser"),
            params: { projectId: "p-site" },
        });
        api.restore();
        expect(api.calls).toContain("GET /api/projects/p-site/sources?range=30&dimension=channel");
    });

    it("answers 404 for an extension, which has no sources", async () => {
        const api = mockApi(accountRoutes);
        const thrown = await loader({
            request: new Request("http://localhost/projects/p-ext/sources"),
            params: { projectId: "p-ext" },
        }).catch((error: unknown) => error);
        api.restore();
        expect((thrown as Response).status).toBe(404);
    });
});

describe("sources loader with a goal that is gone", () => {
    it("opens without it rather than failing", async () => {
        const api = mockApi((method, path) => {
            if (path.startsWith("/api/projects/p-site/sources"))
                return path.includes("goal=")
                    ? json({ error: "No such goal" }, 404)
                    : json(NO_GOAL);
            if (path === "/api/projects/p-site/goals") return json({ goals: [SIGNED] });
            return accountRoutes(method, path);
        });
        const data = await loader({
            request: new Request("http://localhost/projects/p-site/sources?goal=gone"),
            params: { projectId: "p-site" },
        });
        api.restore();
        expect(data.report.goal).toBeNull();
    });
});

describe("Sources' download", () => {
    it("downloads the open grouping with the goal", () => {
        renderSources();
        expect(screen.getByRole("link", { name: "Download CSV" })).toHaveAttribute(
            "href",
            "/projects/p-site/sources.csv?goal=g1",
        );
    });
});

describe("SourcesView, visits", () => {
    const WITH_VISITS: SourcesReport = {
        ...REPORT,
        visitsFrom: null,
        rows: [
            {
                ...REPORT.rows[0]!,
                visits: { visits: 150, bounces: 60, bounceRate: 0.4, averageSeconds: 75 },
            },
            {
                ...REPORT.rows[1]!,
                visits: { visits: 4, bounces: null, bounceRate: null, averageSeconds: null },
            },
            { ...REPORT.rows[2]!, visits: null },
        ],
    };

    it("shows each value's visits, bounce rate and visit duration", () => {
        renderSources(WITH_VISITS);
        const social = within(table().getByRole("row", { name: /^Social/ }));
        expect(social.getByText("150")).toBeTruthy();
        expect(social.getByText("40.0%")).toBeTruthy();
        expect(social.getByText("1m 15s")).toBeTruthy();
    });

    it("names the dash under 5 visits", () => {
        renderSources(WITH_VISITS);
        expect(
            within(table().getByRole("row", { name: /^\(direct\)/ })).getAllByText(
                "fewer than 5 visits",
            ),
        ).toHaveLength(2);
    });

    it("has no accessibility violations", async () => {
        const { container } = renderSources(WITH_VISITS);
        await expectNoAxeViolations(container);
    });
});

// With a goal chosen, the trend charts it, as every report's does.
describe("Sources' chart with a goal", () => {
    const CHARTED: SourcesReport = { ...REPORT, goalSeries: mockGoalSeries(REPORT.series.lines) };

    it("draws the goal's conversion rate by channel, with the toggle", () => {
        renderSources(CHARTED);
        expect(
            screen.getByRole("heading", { name: "Conversion rate to Clicked by channel" }),
        ).toBeTruthy();
        expect(
            within(screen.getByRole("navigation", { name: "Goal chart" })).getByRole("link", {
                name: "Conversions",
            }),
        ).toHaveAttribute("href", "/projects/p-site/sources?goal=g1&chart=conversions");
    });

    it("draws its conversions when chosen", () => {
        renderRoute(
            <SourcesView
                context={projectContext(SITE)}
                scope={THIRTY}
                bounds={BOUNDS}
                report={CHARTED}
                goals={[CLICKED]}
                goalChart="conversions"
            />,
        );
        expect(
            screen.getByRole("heading", { name: "Conversions to Clicked by channel" }),
        ).toBeTruthy();
    });

    it("draws visitors with no goal", () => {
        renderSources(NO_GOAL);
        expect(screen.queryByRole("navigation", { name: "Goal chart" })).toBeNull();
    });
});
