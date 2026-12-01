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
