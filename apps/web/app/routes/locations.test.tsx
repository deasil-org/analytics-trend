import { screen, within } from "@testing-library/react";
import { userEvent } from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { expectNoAxeViolations } from "../lib/axe.ts";
import {
    COUNTRIES,
    LANGUAGES,
    mockBreakdown,
    REGIONS_OF_CANADA,
    REGIONS_OF_SLOVENIA,
} from "../lib/mocks/report.ts";
import { renderRoute } from "../lib/render.tsx";
import type { Scope } from "../lib/scope.ts";
import { accountRoutes, json, mockApi, NOW, projectContext, SITE } from "../lib/test-fixtures.ts";
import { loader, LocationsView } from "./locations.tsx";

const THIRTY: Scope = { range: { kind: "preset", days: 30 }, filters: [] };
const CANADA: Scope = { ...THIRTY, filters: [{ dimension: "country", value: "CA" }] };
const BOUNDS = { first: "2026-09-01", today: NOW.slice(0, 10) };

function view(scope: Scope, breakdown = COUNTRIES, tab: "country" | "language" = "country") {
    return renderRoute(
        <LocationsView
            context={projectContext()}
            scope={scope}
            bounds={BOUNDS}
            view={tab}
            breakdown={breakdown}
        />,
    );
}

describe("Locations loader", () => {
    it("asks for countries in the scope", async () => {
        const api = mockApi((method, path) =>
            path.startsWith("/api/projects/p-site/breakdown")
                ? json(COUNTRIES)
                : accountRoutes(method, path),
        );
        const data = await loader({
            request: new Request("http://localhost/projects/p-site/locations?range=7"),
            params: { projectId: "p-site" },
        });
        api.restore();

        expect(api.calls).toContain("GET /api/projects/p-site/breakdown?dimension=country&range=7");
        expect(data.scope.range).toEqual({ kind: "preset", days: 7 });
    });

    it("asks for a country's regions once that country is the filter", async () => {
        const api = mockApi((method, path) =>
            path.startsWith("/api/projects/p-site/breakdown")
                ? json(REGIONS_OF_CANADA)
                : accountRoutes(method, path),
        );
        await loader({
            request: new Request("http://localhost/projects/p-site/locations?filter=country%3ACA"),
            params: { projectId: "p-site" },
        });
        api.restore();

        expect(api.calls).toContain(
            "GET /api/projects/p-site/breakdown?dimension=region&range=30&filter=country%3ACA",
        );
    });
});

describe("LocationsView", () => {
    it("lists countries by name, each a link that filters to it and keeps the range", () => {
        view({ ...THIRTY, range: { kind: "preset", days: 7 } });
        const table = within(screen.getByRole("grid", { name: "Countries" }));
        expect(table.getByRole("link", { name: /^Canada/ })).toHaveAttribute(
            "href",
            "/projects/p-site/locations?range=7&filter=country%3ACA",
        );
        expect(screen.getByRole("region", { name: "Visitors by country" })).toBeTruthy();
    });

    it("lists a country's regions under its name", () => {
        view(CANADA, REGIONS_OF_CANADA);
        expect(screen.getByRole("heading", { name: "Regions of Canada" })).toBeTruthy();
        expect(screen.getByRole("link", { name: /^Ontario/ })).toHaveAttribute(
            "href",
            "/projects/p-site/locations?filter=country%3ACA&filter=region%3AOntario",
        );
        expect(screen.getByText(/38 visitors in this range have no region recorded/)).toBeTruthy();
    });

    it("says which countries have regions when the filtered one does not, and nothing that contradicts it", () => {
        view({ ...THIRTY, filters: [{ dimension: "country", value: "SI" }] }, REGIONS_OF_SLOVENIA);
        expect(screen.getByText(/Regions are recorded for 21 countries/)).toBeTruthy();
        expect(screen.getByRole("link", { name: "Which countries" })).toHaveAttribute(
            "href",
            expect.stringContaining("/docs/guide/what-is-analyticstrend"),
        );
        expect(screen.queryByText("Nothing in this range yet.")).toBeNull();
        expect(screen.queryByText(/no region recorded/)).toBeNull();
    });

    it("names the filters that match nothing, and offers to clear them", () => {
        view(
            { ...THIRTY, filters: [{ dimension: "browser", value: "Safari" }] },
            mockBreakdown("country", [], { filters: [{ dimension: "browser", value: "Safari" }] }),
        );
        expect(
            screen.getByText("No visitors match Browser: Safari in the last 30 days."),
        ).toBeTruthy();
        expect(screen.getAllByRole("link", { name: "Clear filters" })[0]).toHaveAttribute(
            "href",
            "/projects/p-site/locations",
        );
    });

    it("waits for the first event on a project that has none", () => {
        renderRoute(
            <LocationsView
                context={projectContext({ ...SITE, lastEventAt: null })}
                scope={THIRTY}
                bounds={BOUNDS}
                breakdown={mockBreakdown("country", [])}
            />,
        );
        expect(screen.getByText("Listening for your first event")).toBeTruthy();
    });

    it("has no accessibility violations", async () => {
        const { container } = view(CANADA, REGIONS_OF_CANADA);
        await expectNoAxeViolations(container);
    });

    it("draws no line before the project existed", async () => {
        // SITE was created on September 1; the mock's 30 days start on 23 August.
        view(THIRTY);
        await userEvent.click(
            screen.getByRole("button", { name: "Show Visitors by country as a table" }),
        );
        expect(
            screen.getByRole("rowheader", { name: "Aug 31" }).parentElement?.textContent,
        ).toMatch(/^Aug 31(No data)+$/);
    });

    it("leaves the change column out when the previous period is before the project", () => {
        view(THIRTY, { ...COUNTRIES, scope: { ...COUNTRIES.scope, previous: null } });
        expect(screen.queryByRole("columnheader", { name: /^vs / })).toBeNull();
    });
});

describe("the Locations map", () => {
    it("maps the world without a country filter", () => {
        view(THIRTY);
        expect(screen.getByRole("region", { name: "Map of visitors by country" })).toBeTruthy();
    });

    it("maps a listed country's regions, with a way back to the world", () => {
        view(CANADA, REGIONS_OF_CANADA);
        const map = within(screen.getByRole("region", { name: "Map of visitors by region" }));
        expect(map.getByRole("link", { name: "← World" })).toHaveAttribute(
            "href",
            "/projects/p-site/locations",
        );
    });

    it("goes back to the world without the region either", () => {
        view(
            { ...THIRTY, filters: [...CANADA.filters, { dimension: "region", value: "Ontario" }] },
            REGIONS_OF_CANADA,
        );
        const map = within(screen.getByRole("region", { name: "Map of visitors by region" }));
        expect(map.getByRole("link", { name: "← World" })).toHaveAttribute(
            "href",
            "/projects/p-site/locations",
        );
    });

    it("draws no map for a country whose regions are not recorded", () => {
        view({ ...THIRTY, filters: [{ dimension: "country", value: "SI" }] }, REGIONS_OF_SLOVENIA);
        expect(screen.queryByRole("region", { name: /^Map of/ })).toBeNull();
    });

    it("draws no map while the project waits for its first event, or when nothing matches", () => {
        const { unmount } = renderRoute(
            <LocationsView
                context={projectContext({ ...SITE, lastEventAt: null })}
                scope={THIRTY}
                bounds={BOUNDS}
                breakdown={mockBreakdown("country", [])}
            />,
        );
        expect(screen.queryByRole("region", { name: /^Map of/ })).toBeNull();
        unmount();
        view(
            { ...THIRTY, filters: [{ dimension: "browser", value: "Safari" }] },
            mockBreakdown("country", [], { filters: [{ dimension: "browser", value: "Safari" }] }),
        );
        expect(screen.queryByRole("region", { name: /^Map of/ })).toBeNull();
    });
});

describe("Locations with a goal", () => {
    it("asks for the goal's figures, and keeps the goal in the map's links", async () => {
        const api = mockApi((method, path) =>
            path === "/api/projects/p-site/goals"
                ? json({
                      goals: [
                          {
                              id: "g1",
                              name: "Clicked",
                              kind: "event",
                              eventName: "click",
                              propertyKey: null,
                              propertyValue: null,
                              path: null,
                              filling: false,
                          },
                      ],
                  })
                : path.startsWith("/api/projects/p-site/breakdown")
                  ? json(COUNTRIES)
                  : accountRoutes(method, path),
        );
        const data = await loader({
            request: new Request("http://localhost/projects/p-site/locations?goal=g1"),
            params: { projectId: "p-site" },
        });
        api.restore();
        expect(api.calls).toContain(
            "GET /api/projects/p-site/breakdown?dimension=country&range=30&goal=g1",
        );
        expect(data.goal).toBe("g1");
    });
});

describe("the Languages tab", () => {
    it("asks for languages, within a country when one is the filter", async () => {
        const api = mockApi((method, path) =>
            path.startsWith("/api/projects/p-site/breakdown")
                ? json(LANGUAGES)
                : accountRoutes(method, path),
        );
        const data = await loader({
            request: new Request(
                "http://localhost/projects/p-site/locations?view=language&filter=country%3ACA",
            ),
            params: { projectId: "p-site" },
        });
        api.restore();

        expect(api.calls).toContain(
            "GET /api/projects/p-site/breakdown?dimension=language&range=30&filter=country%3ACA",
        );
        expect(data.view).toBe("language");
    });

    it("is offered beside Countries, keeping the filters", () => {
        view({ ...THIRTY, filters: [{ dimension: "language", value: "pt" }] });
        const tabs = within(screen.getByRole("navigation", { name: "Location reports" }));
        expect(tabs.getByRole("link", { name: "Countries" })).toHaveAttribute(
            "href",
            "/projects/p-site/locations?filter=language%3Apt",
        );
        expect(tabs.getByRole("link", { name: "Languages" })).toHaveAttribute(
            "href",
            "/projects/p-site/locations?filter=language%3Apt&view=language",
        );
    });

    it("lists languages by name, each a filter, with no map", () => {
        view(THIRTY, LANGUAGES, "language");
        const table = within(screen.getByRole("grid", { name: "Languages" }));
        expect(table.getByRole("link", { name: /^Portuguese/ })).toHaveAttribute(
            "href",
            "/projects/p-site/locations?filter=language%3Apt&view=language",
        );
        expect(screen.queryByRole("region", { name: /^Map of/ })).toBeNull();
        expect(screen.getByText(/Languages are recorded from October 12, 2026/)).toBeTruthy();
    });

    it("shows a code it cannot name as the code", () => {
        view(THIRTY, mockBreakdown("language", [["qq", 3, 1]]), "language");
        expect(
            within(screen.getByRole("grid", { name: "Languages" })).getByRole("link", {
                name: /^qq/,
            }),
        ).toBeTruthy();
    });

    it("has no accessibility violations", async () => {
        const { container } = view(THIRTY, LANGUAGES, "language");
        await expectNoAxeViolations(container);
    });
});
