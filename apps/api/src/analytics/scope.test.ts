import { describe, expect, it } from "vitest";
import {
    bucketLabel,
    bucketOf,
    bucketStarts,
    coverageStart,
    filterWhere,
    isoDay,
    isPartial,
    parseFilters,
    parseScope,
    type Scope,
} from "./scope.ts";
import { translateError } from "../i18n/locale.ts";

const NOW = new Date("2026-09-20T15:00:00.000Z");
const PROJECT = { createdAt: new Date("2026-01-05T08:00:00.000Z") };
const day = (iso: string) => new Date(`${iso}T00:00:00.000Z`);

function scope(query: Parameters<typeof parseScope>[0], project = PROJECT, now = NOW): Scope {
    const parsed = parseScope(query, project, now);
    if (!parsed.ok) throw new Error(parsed.error);
    return parsed.scope;
}

function days(value: Scope) {
    return {
        from: isoDay(value.from),
        to: isoDay(value.to),
        previous: value.previous
            ? { from: isoDay(value.previous.from), to: isoDay(value.previous.to) }
            : null,
    };
}

function refusal(query: Parameters<typeof parseScope>[0], project = PROJECT): string {
    const parsed = parseScope(query, project, NOW);
    if (parsed.ok) throw new Error("expected a refusal");
    return translateError("en", parsed);
}

// The route answers in the reader's language, so the
// scope refuses by a key and the values its sentence needs.
describe("parseScope: refusals", () => {
    it("are keys, which each language says in its own words", () => {
        const parsed = parseScope({ range: "14" }, PROJECT, NOW);
        expect(parsed).toEqual({ ok: false, error: "rangeChoice" });
        if (parsed.ok) return;
        expect(translateError("fr", parsed)).not.toBe(translateError("en", parsed));
    });
});

describe("parseScope: ranges", () => {
    it("reads a preset as the days ending today, today included, with the period before it", () => {
        expect(days(scope({ range: "30" }))).toEqual({
            from: "2026-08-22",
            to: "2026-09-20",
            previous: { from: "2026-07-23", to: "2026-08-21" },
        });
    });

    it("keeps every preset's length", () => {
        for (const length of [7, 30, 90, 365]) {
            const value = scope({ range: String(length) });
            expect((value.to.getTime() - value.from.getTime()) / 86_400_000 + 1).toBe(length);
            expect(value.all).toBe(false);
        }
    });

    it("defaults to 30 days", () => {
        expect(days(scope({}))).toEqual(days(scope({ range: "30" })));
    });

    it("refuses a preset it does not offer, naming the parameter", () => {
        expect(refusal({ range: "12" })).toMatch(/range/);
    });

    it("runs all time from the project's creation day, with no previous period", () => {
        const value = scope({ range: "all" });
        expect(days(value)).toEqual({ from: "2026-01-05", to: "2026-09-20", previous: null });
        expect(value.all).toBe(true);
    });

    it("answers all time on a project created today as today alone", () => {
        expect(
            days(scope({ range: "all" }, { createdAt: new Date("2026-09-20T14:00:00.000Z") })),
        ).toEqual({
            from: "2026-09-20",
            to: "2026-09-20",
            previous: null,
        });
    });

    it("reads a custom range of one day, with the day before as its previous period", () => {
        expect(days(scope({ from: "2026-09-20", to: "2026-09-20" }))).toEqual({
            from: "2026-09-20",
            to: "2026-09-20",
            previous: { from: "2026-09-19", to: "2026-09-19" },
        });
    });

    it("prefers a valid custom range over a preset", () => {
        expect(days(scope({ range: "7", from: "2026-08-01", to: "2026-08-31" }))).toEqual({
            from: "2026-08-01",
            to: "2026-08-31",
            previous: { from: "2026-07-01", to: "2026-07-31" },
        });
    });

    it("refuses a custom range that runs backwards, starts before the project, ends after today, is half given or is no date", () => {
        expect(refusal({ from: "2026-09-10", to: "2026-09-01" })).toMatch(/from/);
        expect(refusal({ from: "2026-01-04", to: "2026-01-10" })).toMatch(/from/);
        expect(refusal({ from: "2026-09-01", to: "2026-09-21" })).toMatch(/to/);
        expect(refusal({ from: "2026-09-01" })).toMatch(/to/);
        expect(refusal({ to: "2026-09-01" })).toMatch(/from/);
        expect(refusal({ from: "2026-02-30", to: "2026-03-02" })).toMatch(/from/);
    });
});

describe("parseFilters", () => {
    const filters = (raw: string | string[]) => {
        const parsed = parseFilters(raw);
        if (!parsed.ok) throw new Error(parsed.error);
        return parsed.filters;
    };
    const refused = (raw: string | string[]) => {
        const parsed = parseFilters(raw);
        if (parsed.ok) throw new Error("expected a refusal");
        return translateError("en", parsed);
    };

    it("reads an entry page and a referring site", () => {
        expect(filters(["entry:/pricing", "referrer:www.reddit.com"])).toEqual([
            { dimension: "entry", value: "/pricing" },
            { dimension: "referrer", value: "www.reddit.com" },
        ]);
        // Neither has a (not set) row: an unknown one is unrecorded.
        expect(refused("entry:(not set)")).toContain("channel, source and campaign tags only");
    });

    // A version may hold a colon, a plus or a space: the whole value is kept.
    it("reads a version whole, whatever it holds", () => {
        for (const value of ["1.0:rc", "2.4.0+build.5", "2.4 beta"]) {
            expect(filters(`version:${value}`)).toEqual([{ dimension: "version", value }]);
        }
    });

    it("reads each filter as its dimension and everything after the first colon", () => {
        expect(filters(["country:CA", "browser:Chrome", "campaign:spring:2026"])).toEqual([
            { dimension: "country", value: "CA" },
            { dimension: "browser", value: "Chrome" },
            { dimension: "campaign", value: "spring:2026" },
        ]);
        expect(filters(["medium:email", "content:header", "term:soup"])).toEqual([
            { dimension: "medium", value: "email" },
            { dimension: "content", value: "header" },
            { dimension: "term", value: "soup" },
        ]);
    });

    it("keeps quotes, percent signs and backslashes as they are", () => {
        expect(filters("source:o'brien%\\x")).toEqual([
            { dimension: "source", value: "o'brien%\\x" },
        ]);
    });

    it("accepts (not set) for channel, source and the campaign tags only", () => {
        expect(filters("channel:(not set)")).toEqual([
            { dimension: "channel", value: "(not set)" },
        ]);
        for (const dimension of ["medium", "content", "term"]) {
            expect(filters(`${dimension}:(not set)`)).toEqual([{ dimension, value: "(not set)" }]);
        }
        expect(refused("country:(not set)")).toMatch(/filter/);
    });

    it("refuses what it cannot use, naming the parameter and never the value", () => {
        const long = "x".repeat(201);
        for (const raw of [
            "city:Toronto",
            "country:",
            "country",
            `source:${long}`,
            ["country:CA", "country:US"],
            "region:Ontario",
        ]) {
            const error = refused(raw);
            expect(error).toMatch(/filter/);
            expect(error).not.toContain("Toronto");
            expect(error).not.toContain(long);
        }
    });

    it("accepts a region with its country", () => {
        expect(filters(["region:Ontario", "country:CA"])).toEqual([
            { dimension: "region", value: "Ontario" },
            { dimension: "country", value: "CA" },
        ]);
    });
});

describe("filterWhere", () => {
    it("passes every value as a parameter, never inside the SQL text", () => {
        const sql = filterWhere(
            [
                { dimension: "country", value: "CA" },
                { dimension: "source", value: "o'brien%" },
            ],
            "u",
        );
        expect(sql.sql).not.toContain("o'brien");
        expect(sql.values).toEqual(["CA", "o'brien%"]);
        expect(sql.sql).toContain(`"u"."country"`);
    });

    it("matches (not set) to an empty value or the rollup's (other)", () => {
        const sql = filterWhere([{ dimension: "channel", value: "(not set)" }], "u");
        expect(sql.sql).toContain(`"u"."channel" IS NULL`);
        expect(sql.values).toEqual(["(other)"]);
    });

    it("is always true without filters", () => {
        expect(filterWhere([], "u").sql).toBe("TRUE");
    });
});

describe("buckets", () => {
    it("is by day up to 90 days, by week up to 365, and by month beyond", () => {
        const span = (length: number) => ({
            from: day("2026-01-01"),
            to: new Date(day("2026-01-01").getTime() + (length - 1) * 86_400_000),
        });
        expect(bucketOf(span(90))).toBe("day");
        expect(bucketOf(span(91))).toBe("week");
        expect(bucketOf(span(365))).toBe("week");
        expect(bucketOf(span(366))).toBe("month");
    });

    it("starts weeks on Monday and marks the weeks the range cuts as partial", () => {
        const range = { from: day("2026-09-03"), to: day("2026-09-20") };
        const starts = bucketStarts(range, "week");
        expect(starts.map(isoDay)).toEqual(["2026-08-31", "2026-09-07", "2026-09-14"]);
        expect(starts.map((start) => isPartial(start, "week", range))).toEqual([
            true,
            false,
            false,
        ]);
        expect(
            isPartial(day("2026-09-14"), "week", { from: range.from, to: day("2026-09-19") }),
        ).toBe(true);
    });

    it("labels months by year and month and marks cut months as partial", () => {
        const range = { from: day("2025-11-15"), to: day("2026-02-02") };
        const starts = bucketStarts(range, "month");
        expect(starts.map((start) => bucketLabel(start, "month"))).toEqual([
            "2025-11",
            "2025-12",
            "2026-01",
            "2026-02",
        ]);
        expect(starts.map((start) => isPartial(start, "month", range))).toEqual([
            true,
            false,
            false,
            true,
        ]);
    });

    it("gives every day of a daily range, none of them partial", () => {
        const range = { from: day("2026-09-19"), to: day("2026-09-20") };
        const starts = bucketStarts(range, "day");
        expect(starts.map((start) => bucketLabel(start, "day"))).toEqual([
            "2026-09-19",
            "2026-09-20",
        ]);
        expect(starts.some((start) => isPartial(start, "day", range))).toBe(false);
    });
});

describe("coverageStart", () => {
    it("is the first of the last 90 days, today included", () => {
        expect(isoDay(coverageStart(NOW))).toBe("2026-06-23");
    });
});

describe("parseScope: a previous period before the project", () => {
    const young = { createdAt: new Date("2026-03-01T10:00:00.000Z") };

    it("has none when it ends before the project was created, since nothing could compare", () => {
        expect(days(scope({ range: "365" }, young)).previous).toBeNull();
    });

    it("keeps one that only starts before the project, which has visitors to compare", () => {
        expect(days(scope({ range: "30" }, young)).previous).toEqual({
            from: "2026-07-23",
            to: "2026-08-21",
        });
        expect(days(scope({ from: "2026-03-05", to: "2026-03-10" }, young)).previous).toEqual({
            from: "2026-02-27",
            to: "2026-03-04",
        });
    });
});

describe("isPartial and today", () => {
    it("marks the bucket holding today as partial, since today is still arriving", () => {
        const range = { from: day("2026-09-14"), to: day("2026-09-20") };
        const today = day("2026-09-20");
        expect(isPartial(day("2026-09-20"), "day", range, today)).toBe(true);
        expect(isPartial(day("2026-09-19"), "day", range, today)).toBe(false);
        // A week ending on today's Sunday is still in progress.
        expect(isPartial(day("2026-09-14"), "week", range, today)).toBe(true);
        // A range in the past has no bucket holding today.
        expect(
            isPartial(
                day("2026-09-19"),
                "day",
                { from: day("2026-09-13"), to: day("2026-09-19") },
                today,
            ),
        ).toBe(false);
    });

    it("carries today on the scope", () => {
        expect(isoDay(scope({ range: "7" }).today)).toBe("2026-09-20");
    });
});
