import { describe, expect, it } from "vitest";
import { fromReport } from "./answers.ts";

// An AI's answer says which days were imported and how they count, in English as every answer is.

const text = (result: ReturnType<typeof fromReport>) =>
    (result.content[0] as { text: string }).text;

describe("imported days in an answer", () => {
    it("names the days, the source and how they count", () => {
        const result = fromReport({
            status: 200,
            body: {
                imported: [{ source: "ga4", from: "2024-01-01", to: "2024-06-30" }],
                importedHidden: false,
                totals: {},
            },
        });
        expect(text(result)).toContain(
            "Days 2024-01-01 to 2024-06-30 were imported from Google Analytics: daily totals added up, so visitors over several of those days read higher than distinct visitors.",
        );
        expect(result.structuredContent).toMatchObject({
            importedNote: expect.stringContaining("Google Analytics"),
        });
    });

    it("says when a filter left imported days out", () => {
        const result = fromReport({ status: 200, body: { imported: [], importedHidden: true } });
        expect(text(result)).toContain(
            "Imported days were left out: a filter is set, and imported totals cannot be split by it.",
        );
    });

    it("adds nothing without imported days", () => {
        const result = fromReport({
            status: 200,
            body: { imported: [], importedHidden: false, totals: {} },
        });
        expect(text(result)).not.toContain("were imported from");
        expect(text(result)).not.toContain("were left out");
        expect(result.structuredContent).not.toHaveProperty("importedNote");
    });
});

describe("visitors counted without storing anything, in an answer", () => {
    it("get_retention says day-only visitors are left out", () => {
        const result = fromReport({
            status: 200,
            body: { cohorts: [], visitors: 10, dayOnlyVisitors: 4 },
        });
        expect(text(result)).toContain(
            "40% of visitors were counted without storing anything and can't be followed from one day to the next, so they are not in these cohorts.",
        );
        expect(result.structuredContent).toMatchObject({
            dayOnlyNote: expect.stringContaining("40%"),
        });
    });

    it("get_retention says Storage is off when every visitor is day-only", () => {
        const result = fromReport({
            status: 200,
            body: { cohorts: [], visitors: 6, dayOnlyVisitors: 6 },
        });
        expect(text(result)).toContain("Retention needs Storage on");
    });

    it("the overview says they are counted once a day, and are never new", () => {
        const result = fromReport({
            status: 200,
            body: { totals: { visitors: 9, newVisitors: 2, dayOnlyVisitors: 5 } },
        });
        expect(text(result)).toContain(
            "Visitors counted without storing anything are counted once a day, and are never new: only a visitor with a stored ID can be.",
        );
    });

    it("funnels and journeys say they are followed within one day", () => {
        for (const body of [
            { steps: [], dayOnlyVisitors: 2 },
            { columns: [], dayOnlyVisitors: 2 },
        ]) {
            expect(text(fromReport({ status: 200, body }))).toContain(
                "Visitors counted without storing anything are followed within one day (UTC) only.",
            );
        }
    });

    it("adds nothing when there are none", () => {
        for (const body of [
            { cohorts: [], visitors: 10, dayOnlyVisitors: 0 },
            { totals: { visitors: 9, newVisitors: 2, dayOnlyVisitors: 0 } },
            { steps: [], dayOnlyVisitors: 0 },
        ]) {
            const result = fromReport({ status: 200, body });
            expect(text(result)).not.toContain("without storing anything");
            expect(result.structuredContent).not.toHaveProperty("dayOnlyNote");
        }
    });
});
