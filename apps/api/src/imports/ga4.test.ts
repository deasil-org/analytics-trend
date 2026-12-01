import { describe, expect, it } from "vitest";
import { fetchUnit, GA4_UNITS, listHostnames, type Ga4Unit } from "./ga4.ts";
import { sourceLabels } from "./labels.ts";

// A GA4 property's daily totals (the Data API's runReport):
// one unit per dimension, paged by offset, in AnalyticsTrend's labels.

const d = (iso: string) => new Date(`${iso}T00:00:00.000Z`);
const TOKENS = { access: "at", refresh: null, expiresAt: Infinity };
type Call = { url: string; body: Record<string, unknown> };

function fakeFetch(answer: (call: Call) => Response): { fetch: typeof fetch; calls: Call[] } {
    const calls: Call[] = [];
    const fake = (async (input: string | URL | Request, init?: RequestInit) => {
        const call = {
            url: String(input),
            body: init?.body ? (JSON.parse(String(init.body)) as Record<string, unknown>) : {},
        };
        calls.push(call);
        return answer(call);
    }) as typeof fetch;
    return { fetch: fake, calls };
}
const json = (body: unknown, status = 200, headers: Record<string, string> = {}) =>
    new Response(JSON.stringify(body), {
        status,
        headers: { "content-type": "application/json", ...headers },
    });
const unit = (dimension: Ga4Unit["dimension"]) =>
    GA4_UNITS.find((each) => each.dimension === dimension)!;
const report = (rows: [string[], string[]][], extra: Record<string, unknown> = {}) => ({
    rows: rows.map(([dimensions, metrics]) => ({
        dimensionValues: dimensions.map((value) => ({ value })),
        metricValues: metrics.map((value) => ({ value })),
    })),
    rowCount: rows.length,
    ...extra,
});

describe("fetchUnit", () => {
    it("maps the total: users, new users, views, visits, bounces and seconds", async () => {
        const { fetch, calls } = fakeFetch(() =>
            json(report([[["20240101"], ["10", "4", "30", "12", "8", "600.5"]]])),
        );
        const result = await fetchUnit(
            TOKENS,
            {
                propertyId: "11",
                hostname: null,
                unit: unit("total"),
                from: d("2024-01-01"),
                to: d("2024-01-31"),
                offset: 0,
            },
            fetch,
        );
        expect(result.days).toEqual([
            {
                day: d("2024-01-01"),
                dimension: "total",
                value: "",
                visitors: 10,
                newVisitors: 4,
                views: 30,
                visits: 12,
                bounces: 4,
                seconds: 601,
            },
        ]);
        expect(result.nextOffset).toBeNull();
        expect(result.withheld).toBe(false);
        expect(calls[0]!.url).toBe(
            "https://analyticsdata.googleapis.com/v1beta/properties/11:runReport",
        );
        expect(calls[0]!.body).toMatchObject({
            dateRanges: [{ startDate: "2024-01-01", endDate: "2024-01-31" }],
            dimensions: [{ name: "date" }],
            offset: 0,
        });
        expect(calls[0]!.body.dimensionFilter).toBeUndefined();
    });

    it("maps sources through our own labels, summing what reads as one", async () => {
        const { fetch } = fakeFetch(() =>
            json(
                report([
                    [
                        ["20240101", "google", "organic", "(organic)", "(not set)", "(not set)"],
                        ["5", "6", "4", "120"],
                    ],
                    [
                        [
                            "20240101",
                            "news.ycombinator.com",
                            "referral",
                            "(referral)",
                            "(not set)",
                            "(not set)",
                        ],
                        ["2", "2", "1", "30"],
                    ],
                    [
                        ["20240101", "(direct)", "(none)", "(direct)", "(not set)", "(not set)"],
                        ["3", "3", "3", "0"],
                    ],
                    [
                        ["20240101", "newsletter", "email", "spring", "(not set)", "(not set)"],
                        ["1", "1", "1", "10"],
                    ],
                ]),
            ),
        );
        const result = await fetchUnit(
            TOKENS,
            {
                propertyId: "11",
                hostname: null,
                unit: unit("source"),
                from: d("2024-01-01"),
                to: d("2024-01-01"),
                offset: 0,
            },
            fetch,
        );
        const row = (dimension: string, value: string) =>
            result.days.find((each) => each.dimension === dimension && each.value === value);
        const google = sourceLabels({ utmSource: "google", utmMedium: "organic" });
        expect(row("source", google.source)).toMatchObject({
            visitors: 5,
            visits: 6,
            bounces: 2,
            seconds: 120,
        });
        expect(row("channel", google.channel)).toMatchObject({ visitors: 5 });
        expect(row("referrer", "news.ycombinator.com")).toMatchObject({ visitors: 2 });
        expect(row("source", "(direct)")).toMatchObject({ visitors: 3, visits: 3, bounces: 0 });
        expect(row("channel", "Direct")).toMatchObject({ visitors: 3 });
        expect(row("campaign", "spring")).toMatchObject({ visitors: 1 });
        expect(row("campaign", "(organic)")).toBeUndefined();
    });

    it("maps pages, countries, regions and events", async () => {
        const answer: Record<string, ReturnType<typeof report>> = {
            pagePath: report([
                [
                    ["20240101", "/pricing"],
                    ["9", "6"],
                ],
            ]),
            region: report([
                [["20240101", "CA", "Ontario"], ["4"]],
                [["20240101", "FR", "Le Marin"], ["1"]],
            ]),
            eventName: report([
                [
                    ["20240101", "sign_up"],
                    ["7", "5"],
                ],
            ]),
        };
        const { fetch } = fakeFetch((call) => {
            const names = (call.body.dimensions as { name: string }[]).map((each) => each.name);
            return json(answer[names.find((name) => name in answer)!]);
        });
        const range = {
            propertyId: "11",
            hostname: null,
            from: d("2024-01-01"),
            to: d("2024-01-01"),
            offset: 0,
        };
        expect((await fetchUnit(TOKENS, { ...range, unit: unit("path") }, fetch)).days).toEqual([
            { day: d("2024-01-01"), dimension: "path", value: "/pricing", visitors: 6, views: 9 },
        ]);
        expect((await fetchUnit(TOKENS, { ...range, unit: unit("region") }, fetch)).days).toEqual([
            { day: d("2024-01-01"), dimension: "region", value: "Ontario", visitors: 4 },
        ]);
        expect((await fetchUnit(TOKENS, { ...range, unit: unit("events") }, fetch)).events).toEqual(
            [{ day: d("2024-01-01"), name: "sign_up", count: 7, visitors: 5 }],
        );
    });

    it("pages by offset, filters to the chosen site and says when Google withheld rows", async () => {
        const { fetch, calls } = fakeFetch(() =>
            json({
                ...report([[["20240101"], ["1", "0", "1", "1", "1", "1"]]]),
                rowCount: 3,
                metadata: { subjectToThresholding: true },
            }),
        );
        const result = await fetchUnit(
            TOKENS,
            {
                propertyId: "11",
                hostname: "shop.example",
                unit: unit("total"),
                from: d("2024-01-01"),
                to: d("2024-01-01"),
                offset: 0,
                limit: 1,
            },
            fetch,
        );
        expect(result.nextOffset).toBe(1);
        expect(result.withheld).toBe(true);
        expect(calls[0]!.body.dimensionFilter).toEqual({
            filter: {
                fieldName: "hostName",
                stringFilter: { matchType: "EXACT", value: "shop.example" },
            },
        });
    });

    it("a 429 is a quota error with a wait, a 401 a sign-in error", async () => {
        const busy = fakeFetch(() => json({ error: { status: "RESOURCE_EXHAUSTED" } }, 429));
        const input = {
            propertyId: "11",
            hostname: null,
            unit: unit("total"),
            from: d("2024-01-01"),
            to: d("2024-01-01"),
            offset: 0,
        };
        await expect(fetchUnit(TOKENS, input, busy.fetch)).rejects.toMatchObject({
            kind: "quota",
            retryAfterMs: 60_000,
        });
        const signedOut = fakeFetch(() => json({}, 401));
        await expect(fetchUnit(TOKENS, input, signedOut.fetch)).rejects.toMatchObject({
            kind: "auth",
        });
    });
});

describe("listHostnames", () => {
    it("lists the sites a property saw, busiest first", async () => {
        const { fetch, calls } = fakeFetch(() =>
            json(
                report([
                    [["example.com"], ["90"]],
                    [["shop.example.com"], ["10"]],
                ]),
            ),
        );
        expect(await listHostnames(TOKENS, "11", fetch)).toEqual([
            "example.com",
            "shop.example.com",
        ]);
        expect(calls[0]!.body).toMatchObject({ dimensions: [{ name: "hostName" }] });
    });
});
