import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { renderRoute } from "../lib/render.tsx";
import { SITE, NOW } from "../lib/test-fixtures.ts";
import { ProjectHeader } from "./page-header.tsx";

describe("ProjectHeader with a scope", () => {
    const scope = {
        range: { kind: "preset", days: 7 } as const,
        filters: [{ dimension: "browser" as const, value: "Chrome" }],
    };
    const bounds = { first: "2026-08-01", today: "2026-09-21" };

    it("shows the range picker and the filters in force", () => {
        renderRoute(
            <ProjectHeader
                project={SITE}
                now={NOW}
                title="Devices"
                scope={scope}
                bounds={bounds}
                path="/projects/p-site/devices"
            />,
        );
        expect(screen.getByRole("navigation", { name: "Date range" })).toBeTruthy();
        expect(screen.getByRole("button", { name: "Remove filter Browser: Chrome" })).toBeTruthy();
    });

    it("can leave the range out and keep the filters, for a page the range does not apply to", () => {
        renderRoute(
            <ProjectHeader
                project={SITE}
                now={NOW}
                title="Retention"
                scope={scope}
                bounds={bounds}
                path="/projects/p-site/retention"
                hideRange
            />,
        );
        expect(screen.queryByRole("navigation", { name: "Date range" })).toBeNull();
        expect(screen.getByRole("button", { name: "Remove filter Browser: Chrome" })).toBeTruthy();
    });
});

describe("ProjectHeader's note on days", () => {
    const scope = { range: { kind: "preset", days: 7 } as const, filters: [] };
    const bounds = { first: "2026-08-01", today: "2026-09-21" };

    it("says report days are UTC when the account's zone is not", () => {
        renderRoute(
            <ProjectHeader
                project={SITE}
                now={NOW}
                title="Overview"
                scope={scope}
                bounds={bounds}
                path="/projects/p-site"
                timeZone="America/Toronto"
            />,
        );
        expect(screen.getByText("Days in UTC")).toBeTruthy();
        // With the range, among the controls for the whole page.
        expect(screen.getByText("Days in UTC").closest(".dc-page-header-actions")).toBeTruthy();
    });

    it("says nothing when the account is on UTC, or the page has no range", () => {
        const { unmount } = renderRoute(
            <ProjectHeader
                project={SITE}
                now={NOW}
                title="Overview"
                scope={scope}
                bounds={bounds}
                path="/projects/p-site"
                timeZone="UTC"
            />,
        );
        expect(screen.queryByText("Days in UTC")).toBeNull();
        unmount();
        renderRoute(
            <ProjectHeader project={SITE} now={NOW} title="Setup" timeZone="America/Toronto" />,
        );
        expect(screen.queryByText("Days in UTC")).toBeNull();
    });
});
