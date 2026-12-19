import { screen, within } from "@testing-library/react";
import { userEvent } from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { expectNoAxeViolations } from "../lib/axe.ts";
import { renderRoute } from "../lib/render.tsx";
import type { Scope } from "../lib/scope.ts";
import {
    EXTENSION,
    SITE,
    NOW,
    accountRoutes,
    json,
    mockApi,
    projectContext,
} from "../lib/test-fixtures.ts";
import { loader, RetentionView, type Cohort } from "./retention.tsx";

const COHORTS: Cohort[] = [
    { cohortWeek: "2026-08-31", weekOffset: 0, users: 4 },
    { cohortWeek: "2026-08-31", weekOffset: 1, users: 3 },
    { cohortWeek: "2026-09-07", weekOffset: 0, users: 2 },
];

const THIRTY: Scope = { range: { kind: "preset", days: 30 }, filters: [] };
const CANADA: Scope = { ...THIRTY, filters: [{ dimension: "country", value: "CA" }] };

function renderRetention(overrides: Partial<Parameters<typeof RetentionView>[0]> = {}) {
    return renderRoute(
        <RetentionView
            context={projectContext(EXTENSION)}
            cohorts={COHORTS}
            scope={THIRTY}
            bounds={{ first: "2026-09-01", today: NOW.slice(0, 10) }}
            {...overrides}
        />,
    );
}

// The chart shows first, as on every report; the cohort table is its Table view.
async function showTable() {
    await userEvent.click(screen.getByRole("button", { name: "Show Weekly cohorts as a table" }));
}

describe("RetentionView", () => {
    it("draws the cohorts as a chart, with the cohort table behind the Table switch", async () => {
        renderRetention();

        expect(screen.getByRole("img", { name: /share of each cohort back/i })).toBeTruthy();
        expect(screen.queryByRole("table")).toBeNull();
        await showTable();
        expect(screen.getByRole("table")).toBeTruthy();
    });

    it("prints the percentage in every cell rather than shading it", async () => {
        renderRetention();
        await showTable();

        // Colour is never the only signal, and a
        // heat-shaded cohort grid is the usual place that rule gets broken.
        expect(screen.getByText(/75% \(3\)/)).toBeTruthy();
    });

    it("computes retention against the cohort's own week-0 size", async () => {
        renderRetention();
        await showTable();

        // 3 of the 4 who started that week, not 3 of everyone.
        expect(screen.getByText(/100% \(4\)/)).toBeTruthy();
        expect(screen.getByText(/75% \(3\)/)).toBeTruthy();
    });

    // The API sends no row for a week nobody came back in. On 21 September the
    // cohort of 7 September has reached its week 1 (from the 14th), so a missing
    // week 1 means nobody came back: 0%. The cohort of 21 September has not
    // reached its week 1 yet, and printing 0% there would claim everybody
    // churned, which is a different and much worse statement.
    it("tells a week nobody came back in from one the cohort has not reached", async () => {
        renderRetention({
            cohorts: [...COHORTS, { cohortWeek: "2026-09-21", weekOffset: 0, users: 1 }],
        });
        await showTable();

        const reached = screen.getByRole("row", { name: /2026-09-07/ });
        expect(within(reached).queryByLabelText(/not reached yet/i)).toBeNull();
        expect(within(reached).getByText("0% (0)")).toBeTruthy();
        const young = screen.getByRole("row", { name: /2026-09-21/ });
        expect(within(young).getByLabelText(/not reached yet/i)).toBeTruthy();
    });

    it("uses a real table with row and column headers", async () => {
        renderRetention();
        await showTable();

        const table = screen.getByRole("table");
        expect(within(table).getByRole("columnheader", { name: /week 1/i })).toBeTruthy();
        expect(within(table).getByRole("rowheader", { name: "2026-08-31" })).toBeTruthy();
    });

    it("puts its wide table in a labelled region the keyboard can reach", async () => {
        renderRetention();
        await showTable();
        const region = screen.getByRole("region", { name: /each row is the week/i });
        expect(region.getAttribute("tabindex")).toBe("0");
        expect(region.querySelector("table.cohorts")).toBeTruthy();
    });

    it("explains what the axes mean", async () => {
        renderRetention();
        await showTable();

        // A cohort grid is unreadable without knowing which way is which, and the
        // caption is where a screen reader hears it first.
        expect(
            screen.getByText(/each row is the week a group of users was first seen/i),
        ).toBeTruthy();
    });

    it("says retention needs a week of data rather than showing an empty grid", () => {
        renderRetention({ cohorts: [] });

        expect(screen.getByText(/no cohorts yet/i)).toBeTruthy();
        expect(screen.queryByRole("table")).toBeNull();
    });

    it("has no accessibility violations, populated or empty", async () => {
        const populated = renderRetention();
        await expectNoAxeViolations(populated.container);
        await showTable();
        await expectNoAxeViolations(populated.container);
        populated.unmount();

        const empty = renderRetention({ cohorts: [] });
        await expectNoAxeViolations(empty.container);
    });
});

describe("Retention and the scope", () => {
    it("shows the filters in force and no range, saying why", () => {
        renderRetention({ scope: CANADA });
        expect(screen.queryByRole("navigation", { name: "Date range" })).toBeNull();
        expect(screen.getByRole("button", { name: "Remove filter Country: Canada" })).toBeTruthy();
        expect(screen.getByText(/the date range does not apply here/)).toBeTruthy();
    });

    it("asks the API for cohorts of the filtered visitors only", async () => {
        const api = mockApi((method, path) =>
            path.startsWith("/api/projects/p-site/retention")
                ? json({ filters: [], cohorts: [] })
                : accountRoutes(method, path),
        );
        await loader({
            request: new Request(
                "http://localhost/projects/p-site/retention?range=7&filter=country%3ACA",
            ),
            params: { projectId: "p-site" },
        });
        api.restore();
        expect(api.calls).toContain("GET /api/projects/p-site/retention?filter=country%3ACA");
    });
});

describe("Retention's download", () => {
    it("downloads the cohorts", () => {
        renderRetention();
        expect(screen.getByRole("link", { name: "Download CSV" })).toHaveAttribute(
            "href",
            expect.stringMatching(/^\/projects\/[^/]+\/retention\.csv/),
        );
    });
});

describe("RetentionView and visitors counted without storing anything", () => {
    it("says what share of visitors the cohorts leave out", () => {
        renderRetention({
            context: projectContext(SITE),
            dayOnly: { visitors: 10, dayOnlyVisitors: 4 },
        });
        expect(
            screen.getByText(
                "40% of visitors were counted without storing anything and can't be followed from one day to the next, so they are not in these cohorts.",
            ),
        ).toBeTruthy();
    });

    it("explains an empty retention when every visitor is day-only, and links to the setting", () => {
        renderRetention({
            context: projectContext(SITE),
            cohorts: [],
            dayOnly: { visitors: 7, dayOnlyVisitors: 7 },
        });
        expect(screen.getByText(/Storage is off for this site/)).toBeTruthy();
        expect(
            screen
                .getByRole("link", { name: "change it in the project's settings" })
                .getAttribute("href"),
        ).toBe(`/projects/${SITE.id}/settings`);
        expect(screen.queryByText(/were counted without storing anything/)).toBeNull();
    });

    it("says nothing when no visitor is day-only", () => {
        renderRetention({ dayOnly: { visitors: 10, dayOnlyVisitors: 0 } });
        expect(screen.queryByText(/without storing anything/)).toBeNull();
        expect(screen.queryByText(/Storage is off/)).toBeNull();
    });
});
