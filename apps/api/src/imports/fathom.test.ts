import { describe, expect, it } from "vitest";
import {
    FATHOM_UNITS,
    fetchFathomEvent,
    fetchFathomUnit,
    FathomError,
    listFathomEvents,
    listFathomSites,
    type FathomUnit,
} from "./fathom.ts";
import { sourceLabels } from "./labels.ts";

// A Fathom site's daily totals through its API (usefathom.com/api, checked
// 8 November 2026), read with a token the person pastes.

const d = (iso: string) => new Date(`${iso}T00:00:00.000Z`);
type Call = { url: URL; headers: Headers };
function fakeFetch(answer: (call: Call) => Response): { fetch: typeof fetch; calls: Call[] } {
    const calls: Call[] = [];
    const fake = (async (input: string | URL | Request, init?: RequestInit) => {
        const call = { url: new URL(String(input)), headers: new Headers(init?.headers) };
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
const unit = (dimension: FathomUnit["dimension"]) =>
    FATHOM_UNITS.find((each) => each.dimension === dimension)!;
const range = { siteId: "ABCDEF", from: d("2024-01-01"), to: d("2024-01-31") };

describe("listFathomSites", () => {
    it("pages through the sites with the token", async () => {
        const { fetch, calls } = fakeFetch((call) =>
            call.url.searchParams.get("starting_after") === "S1"
                ? json({ has_more: false, data: [{ id: "S2", name: "Shop" }] })
                : json({ has_more: true, data: [{ id: "S1", name: "Blog" }] }),
        );
        expect(await listFathomSites("tok", fetch)).toEqual([
            { id: "S1", name: "Blog" },
            { id: "S2", name: "Shop" },
        ]);
        expect(calls[0]!.url.origin + calls[0]!.url.pathname).toBe(
            "https://api.usefathom.com/v1/sites",
        );
        expect(calls[0]!.headers.get("authorization")).toBe("Bearer tok");
    });

    it("a refused token is a sign-in error, a 429 a wait", async () => {
        await expect(
            listFathomSites("bad", fakeFetch(() => json({}, 401)).fetch),
        ).rejects.toMatchObject({ kind: "auth" });
        const error = await listFathomSites(
            "tok",
            fakeFetch(() => json({}, 429, { "retry-after": "30" })).fetch,
        ).catch((caught: unknown) => caught);
        expect(error).toBeInstanceOf(FathomError);
        expect(error).toMatchObject({ kind: "quota", retryAfterMs: 30_000 });
    });
});

describe("fetchFathomUnit", () => {
    it("maps the total per day: visitors, views, visits, bounces and seconds", async () => {
        const { fetch, calls } = fakeFetch(() =>
            json([
                {
                    date: "2024-01-02",
                    uniques: "10",
                    pageviews: "30",
                    visits: "12",
                    bounce_rate: 0.25,
                    avg_duration: "50",
                },
            ]),
        );
        const result = await fetchFathomUnit("tok", { ...range, unit: unit("total") }, fetch);
        expect(result).toEqual({
            days: [
                {
                    day: d("2024-01-02"),
                    dimension: "total",
                    value: "",
                    visitors: 10,
                    views: 30,
                    visits: 12,
                    bounces: 3,
                    seconds: 600,
                },
            ],
            // Fathom's page views, as the page_view events this project would have sent.
            events: [{ day: d("2024-01-02"), name: "page_view", count: 30, visitors: 10 }],
            tooMany: false,
        });
        const params = Object.fromEntries(calls[0]!.url.searchParams);
        expect(params).toMatchObject({
            entity: "pageview",
            entity_id: "ABCDEF",
            aggregates: "visits,uniques,pageviews,avg_duration,bounce_rate",
            date_grouping: "day",
            date_from: "2024-01-01 00:00:00",
            date_to: "2024-01-31 23:59:59",
            limit: "1000",
        });
        expect(params.field_grouping).toBeUndefined();
    });

    it("maps pages and sources through our labels", async () => {
        const { fetch } = fakeFetch((call) =>
            call.url.searchParams.get("field_grouping") === "pathname"
                ? json([
                      {
                          date: "2024-01-02",
                          pathname: "/pricing",
                          uniques: 6,
                          pageviews: 9,
                          visits: 7,
                          bounce_rate: 0,
                          avg_duration: 0,
                      },
                  ])
                : json([
                      {
                          date: "2024-01-02",
                          referrer_hostname: "",
                          utm_source: "google",
                          utm_medium: "cpc",
                          utm_campaign: "spring",
                          utm_content: "",
                          utm_term: "",
                          uniques: 4,
                          pageviews: 5,
                          visits: 5,
                          bounce_rate: 0.2,
                          avg_duration: 10,
                      },
                  ]),
        );
        expect(
            (await fetchFathomUnit("tok", { ...range, unit: unit("path") }, fetch)).days,
        ).toEqual([
            { day: d("2024-01-02"), dimension: "path", value: "/pricing", visitors: 6, views: 9 },
        ]);
        const sources = (await fetchFathomUnit("tok", { ...range, unit: unit("source") }, fetch))
            .days;
        const google = sourceLabels({ utmSource: "google", utmMedium: "cpc" });
        expect(sources.find((row) => row.dimension === "source")).toMatchObject({
            value: google.source,
            visitors: 4,
            visits: 5,
            bounces: 1,
            seconds: 50,
        });
        expect(sources.find((row) => row.dimension === "campaign")).toMatchObject({
            value: "spring",
        });
    });

    it("says when an answer may have been cut at 1,000 rows", async () => {
        const rows = Array.from({ length: 1000 }, (_, i) => ({
            date: "2024-01-02",
            pathname: `/p${i}`,
            uniques: 1,
            pageviews: 1,
            visits: 1,
            bounce_rate: 0,
            avg_duration: 0,
        }));
        expect(
            (
                await fetchFathomUnit(
                    "tok",
                    { ...range, unit: unit("path") },
                    fakeFetch(() => json(rows)).fetch,
                )
            ).tooMany,
        ).toBe(true);
    });
});

describe("events", () => {
    it("lists a site's events and reads one's daily totals", async () => {
        const { fetch, calls } = fakeFetch((call) =>
            call.url.pathname.endsWith("/events")
                ? json({ has_more: false, data: [{ id: "E1", name: "Signup" }] })
                : json([{ date: "2024-01-02", conversions: "7", unique_conversions: "5" }]),
        );
        expect(await listFathomEvents("tok", "ABCDEF", fetch)).toEqual(["Signup"]);
        expect(await fetchFathomEvent("tok", { ...range, name: "Signup" }, fetch)).toEqual([
            { day: d("2024-01-02"), name: "Signup", count: 7, visitors: 5 },
        ]);
        expect(Object.fromEntries(calls[1]!.url.searchParams)).toMatchObject({
            entity: "event",
            site_id: "ABCDEF",
            entity_name: "Signup",
            aggregates: "conversions,unique_conversions",
        });
    });
});

describe("a request that hangs", () => {
    it("gives up after a time limit, so the job can retry it", async () => {
        let signal: unknown;
        const fake = (async (_input: string | URL | Request, init?: RequestInit) => {
            signal = init?.signal;
            return json({ has_more: false, data: [] });
        }) as typeof fetch;
        await listFathomSites("tok", fake);
        expect(signal).toBeInstanceOf(AbortSignal);
    });
});
