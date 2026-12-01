import { describe, expect, it } from "vitest";
import {
    bucketFor,
    bucketSeries,
    bucketText,
    chartMode,
    clipToProject,
    shareText,
    topWithOthers,
    yDomain,
} from "./states.ts";
import { allMessages } from "../i18n/messages.server.ts";
import { createTranslator } from "../i18n/react.tsx";

const EN = createTranslator("en", allMessages("en"), "dashboard");

const points = (values: (number | null)[]) => values.map((value, i) => ({ label: `d${i}`, value }));

describe("chartMode", () => {
    it("is empty with no known values, even when there are days", () => {
        expect(chartMode([])).toBe("empty");
        expect(chartMode(points([null, null]))).toBe("empty");
    });

    it("is single with one known value, few up to 14, many beyond", () => {
        expect(chartMode(points([null, 4, null]))).toBe("single");
        expect(chartMode(points(Array(14).fill(1)))).toBe("few");
        expect(chartMode(points(Array(15).fill(1)))).toBe("many");
    });

    it("counts zeros as known values: a day with no visitors is data", () => {
        expect(chartMode(points([0, 0]))).toBe("few");
    });
});

describe("bucketFor", () => {
    it("groups by day to 90 days, by week to 365, by month beyond", () => {
        expect(bucketFor(90)).toBe("day");
        expect(bucketFor(91)).toBe("week");
        expect(bucketFor(365)).toBe("week");
        expect(bucketFor(366)).toBe("month");
    });
});

describe("bucketSeries", () => {
    it("sums each ISO week, labelled by its Monday", () => {
        const days = [
            { day: "2026-09-14", value: 1 }, // Monday
            { day: "2026-09-20", value: 2 }, // Sunday, same week
            { day: "2026-09-21", value: 5 }, // next Monday
        ];
        expect(bucketSeries(days, "week")).toEqual([
            { label: "2026-09-14", value: 3 },
            { label: "2026-09-21", value: 5 },
        ]);
    });

    it("keeps a bucket with no data at all as a gap, not a zero", () => {
        expect(
            bucketSeries(
                [
                    { day: "2026-08-03", value: null },
                    { day: "2026-09-01", value: 2 },
                ],
                "month",
            ),
        ).toEqual([
            { label: "2026-08", value: null },
            { label: "2026-09", value: 2 },
        ]);
    });

    it("passes days through untouched", () => {
        expect(bucketSeries([{ day: "2026-09-01", value: null }], "day")).toEqual([
            { label: "2026-09-01", value: null },
        ]);
    });
});

describe("shareText", () => {
    it("reads as counts under 20, so one visitor is never 100%", () => {
        expect(shareText(3, 4, EN)).toBe("3 of 4");
        expect(shareText(19, 19, EN)).toBe("19 of 19");
    });

    it("reads as a percentage from 20, never rounding into a claim the count contradicts", () => {
        expect(shareText(10, 20, EN)).toBe("50%");
        expect(shareText(1, 400, EN)).toBe("<1%");
        expect(shareText(399, 400, EN)).toBe(">99%");
    });

    it("says nothing sensible can be shared of nothing", () => {
        expect(shareText(0, 0, EN)).toBe("0");
    });

    // A share reads as its reader's language writes it.
    it("is written in the page's language", () => {
        const fr = createTranslator("fr", allMessages("fr"), "dashboard");
        const de = createTranslator("de", allMessages("de"), "dashboard");
        expect(shareText(3, 4, fr)).toBe("3 sur 4");
        expect(shareText(3, 4, de)).toBe("3 von 4");
        expect(shareText(10, 20, fr)).toMatch(/^50\s%$/);
        expect(shareText(1, 400, de)).toMatch(/^<1\s%$/);
    });
});

describe("topWithOthers", () => {
    const rows = [9, 8, 7, 6, 5, 4, 3].map((n) => ({ n }));

    it("keeps the top five and folds the rest into others", () => {
        expect(topWithOthers(rows, (row) => row.n)).toEqual({
            rows: rows.slice(0, 5),
            others: { rows: 2, value: 7 },
        });
    });

    it("has no others when everything fits", () => {
        expect(topWithOthers(rows.slice(0, 5), (row) => row.n).others).toBeNull();
    });
});

describe("yDomain", () => {
    it("starts at zero and never collapses to nothing when every value is zero", () => {
        expect(yDomain(points([0, 0, null]))).toEqual([0, 1]);
        expect(yDomain(points([2, 10]))).toEqual([0, 10]);
    });
});

describe("clipToProject", () => {
    // The API gives every bucket of the range, zeros included. A bucket that
    // ended before the project existed is not a zero, it is not data at all.
    it("turns the days before the project into gaps, from the creation day whatever the hour", () => {
        const days = ["2026-08-31", "2026-09-01", "2026-09-02"].map((label) => ({
            label,
            value: 0,
        }));
        expect(
            clipToProject(days, "day", "2026-09-01T18:30:00.000Z").map((point) => point.value),
        ).toEqual([null, 0, 0]);
    });

    it("keeps a week or month the project began in, and keeps it marked partial", () => {
        const weeks = [
            { label: "2026-08-24", value: 0 },
            { label: "2026-08-31", value: 3, partial: true as const },
        ];
        expect(clipToProject(weeks, "week", "2026-09-01")).toEqual([
            { label: "2026-08-24", value: null },
            { label: "2026-08-31", value: 3, partial: true },
        ]);
        const months = ["2026-07", "2026-08", "2026-09"].map((label) => ({ label, value: 1 }));
        expect(clipToProject(months, "month", "2026-08-15").map((point) => point.value)).toEqual([
            null,
            1,
            1,
        ]);
    });
});

describe("bucketText", () => {
    it("names days, weeks and months, and says when one is partial", () => {
        expect(bucketText("2026-09-02", "day", EN)).toBe("Sep 2");
        expect(bucketText("2026-08-31", "week", EN)).toBe("Week of Aug 31, 2026");
        expect(bucketText("2026-09", "month", EN)).toBe("Sep 2026");
        expect(bucketText("2026-09", "month", EN, true)).toBe("Sep 2026 (partial)");
    });
});
