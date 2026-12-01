import { screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { Breakdown } from "../components/report.tsx";
import { expectNoAxeViolations } from "../lib/axe.ts";
import { mockBreakdown, mockGoalSeries, mockVersions } from "../lib/mocks/report.ts";
import { renderRoute } from "../lib/render.tsx";
import type { Scope } from "../lib/scope.ts";
import { DOCS_URL } from "../lib/seo.ts";
import {
    APP,
    accountRoutes,
    EXTENSION,
    json,
    mockApi,
    NOW,
    projectContext,
    SITE,
} from "../lib/test-fixtures.ts";
import { loader, VersionsView } from "./versions.tsx";

// The Versions report: an adoption chart of each day's
// shares by version, newest first, and a table of users per version.

const LIVE_APP = { ...APP, lastEventAt: SITE.lastEventAt };
const SCOPE: Scope = { range: { kind: "preset", days: 7 }, filters: [] };
const BOUNDS = { first: "2026-09-01", today: NOW.slice(0, 10) };
const TABLE = {
    ...mockBreakdown("version", [
        ["2.3.0", 70, 80],
        ["2.4.0", 40, 0],
        ["2.4.0+build.5", 3, 0],
    ]),
    newest: "2.4.0",
};
const VERSIONS = mockVersions(
    [
        ["2.4.0", 35, 40],
        ["2.3.0", 62, 70],
        ["2.4.0+build.5", 3, 3],
    ],
    { newest: "2.4.0" },
);

function view(versions = VERSIONS, breakdown: Breakdown = TABLE) {
    return renderRoute(
        <VersionsView
            context={projectContext(LIVE_APP)}
            scope={SCOPE}
            bounds={BOUNDS}
            versions={versions}
            breakdown={breakdown}
        />,
    );
}

describe("Versions loader", () => {
    it("asks for the adoption and the table, with the range, filters and goal", async () => {
        const api = mockApi((method, path) =>
            path === "/api/projects/summary"
                ? json({ projects: [SITE, EXTENSION, APP] })
                : path.startsWith("/api/projects/p-app/versions")
                  ? json(VERSIONS)
                  : path.startsWith("/api/projects/p-app/breakdown")
                    ? json(TABLE)
                    : accountRoutes(method, path),
        );
        const data = await loader({
            request: new Request(
                "http://localhost/projects/p-app/versions?range=7&filter=country:CA",
            ),
            params: { projectId: "p-app" },
        });
        api.restore();

        expect(api.calls).toContain("GET /api/projects/p-app/versions?range=7&filter=country%3ACA");
        expect(api.calls).toContain(
            "GET /api/projects/p-app/breakdown?dimension=version&range=7&filter=country%3ACA",
        );
        expect(data.versions.newest).toBe("2.4.0");
    });
});

describe("VersionsView", () => {
    it("draws each day's shares by version, newest first and marked", () => {
        view();
        const legend = within(
            screen.getByRole("list", { name: "Share of users by version legend" }),
        );
        expect(legend.getAllByRole("button").map((button) => button.textContent)).toEqual([
            "2.4.0 (newest)",
            "2.3.0",
            "2.4.0+build.5",
        ]);
    });

    it("draws Other as its own, neutral line", () => {
        view(
            mockVersions(
                [
                    ["2.4.0", 50, 50],
                    ["2.3.0", 40, 40],
                ],
                { other: 10 },
            ),
        );
        const legend = within(
            screen.getByRole("list", { name: "Share of users by version legend" }),
        );
        const other = legend.getByRole("button", { name: "Other versions" });
        expect(other.querySelector(".chart-swatch")?.className).toContain("chart-color-other");
    });

    // The API orders the lines newest first, and the
    // page keeps that order, so a filter that changes the numbers repaints none.
    it("keeps each version's colour whatever its users", () => {
        const swatches = () =>
            within(screen.getByRole("list", { name: "Share of users by version legend" }))
                .getAllByRole("button")
                .map((button) => [
                    button.textContent,
                    button.querySelector(".chart-swatch")?.className,
                ]);
        const { unmount } = view(
            mockVersions([
                ["2.4.0", 20, 10],
                ["2.3.0", 80, 40],
            ]),
        );
        const before = swatches();
        unmount();
        view(
            mockVersions([
                ["2.4.0", 90, 90],
                ["2.3.0", 10, 10],
            ]),
        );
        expect(swatches()).toEqual(before);
    });

    it("marks the newest row, and links each row to its filter, a plus and all", () => {
        view();
        const table = within(screen.getByRole("grid", { name: "Versions" }));
        const newest = table.getByRole("row", { name: /^2\.4\.0, filter to this version Newest/ });
        expect(within(newest).getByText("Newest").className).toContain("badge");
        expect(table.getByRole("link", { name: /^2\.4\.0\+build\.5/ })).toHaveAttribute(
            "href",
            "/projects/p-app/versions?range=7&filter=version%3A2.4.0%2Bbuild.5",
        );
        expect(screen.getByRole("link", { name: /download/i }).getAttribute("href")).toBe(
            "/projects/p-app/versions.csv?range=7",
        );
    });

    it("says how many users have no version, why, and how to send one", () => {
        view(VERSIONS, { ...TABLE, unrecorded: 12 });
        expect(
            screen.getByText(
                /12 users in this range have no version recorded: their app sent none, or they came before versions were kept\./,
            ),
        ).toBeTruthy();
        expect(screen.getByRole("link", { name: "How to send a version" })).toHaveAttribute(
            "href",
            `${DOCS_URL}guide/versions#sending-a-version`,
        );
    });

    it("shows no chart when nobody in the range has a version", () => {
        const none = { ...mockBreakdown("version", []), unrecorded: 9, newest: null };
        view(mockVersions([], { unrecorded: 9, newest: null }), none);
        expect(screen.queryByRole("list", { name: /legend/ })).toBeNull();
        expect(screen.queryByRole("img")).toBeNull();
        expect(screen.getByText("No versions in this range.")).toBeTruthy();
        expect(screen.getByText(/9 users in this range have no version recorded/)).toBeTruthy();
    });

    it("has no accessibility violations", async () => {
        const { container } = view();
        await expectNoAxeViolations(container);
    });
});

// With a goal, the adoption chart becomes the goal's rate by version, so a
// release that converts worse shows as its line falling below the others.
describe("Versions' chart with a goal", () => {
    const GOAL = {
        id: "g1",
        name: "Synced",
        kind: "event" as const,
        eventName: "sync_finished",
        propertyKey: null,
        propertyValue: null,
        path: null,
        filling: false,
    };
    const WITH_GOAL = {
        ...VERSIONS,
        goalSeries: mockGoalSeries(VERSIONS.adoption.lines, { other: true }),
    };
    const TABLE_GOAL = { ...TABLE, goal: "g1", goalFrom: null };

    it("draws the goal's rate by version, newest first, with Other", () => {
        renderRoute(
            <VersionsView
                context={projectContext(LIVE_APP)}
                scope={SCOPE}
                bounds={BOUNDS}
                versions={WITH_GOAL}
                breakdown={TABLE_GOAL}
                goals={[GOAL]}
                goal="g1"
            />,
        );
        expect(
            screen.getByRole("heading", { name: "Conversion rate to Synced by version" }),
        ).toBeTruthy();
        const legend = within(
            screen.getByRole("list", { name: "Conversion rate to Synced by version legend" }),
        );
        expect(legend.getAllByRole("button").map((button) => button.textContent)).toEqual([
            "2.4.0 (newest)",
            "2.3.0",
            "2.4.0+build.5",
            "Other versions",
        ]);
    });

    it("asks the versions report for the goal", async () => {
        const api = mockApi((method, path) =>
            path === "/api/projects/summary"
                ? json({ projects: [SITE, EXTENSION, APP] })
                : path === "/api/projects/p-app/goals"
                  ? json({ goals: [GOAL] })
                  : path.startsWith("/api/projects/p-app/versions")
                    ? json(WITH_GOAL)
                    : path.startsWith("/api/projects/p-app/breakdown")
                      ? json(TABLE_GOAL)
                      : accountRoutes(method, path),
        );
        const data = await loader({
            request: new Request(
                "http://localhost/projects/p-app/versions?goal=g1&chart=conversions",
            ),
            params: { projectId: "p-app" },
        });
        api.restore();
        expect(api.calls).toContain("GET /api/projects/p-app/versions?range=30&goal=g1");
        expect(data.goalChart).toBe("conversions");
    });
});
