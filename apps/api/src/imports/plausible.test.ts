import { strToU8, zipSync } from "fflate";
import { describe, expect, it } from "vitest";
import { parsePlausible, PLAUSIBLE_MAX_UNZIPPED, PLAUSIBLE_MAX_UPLOAD } from "./plausible.ts";

// Plausible's CSV export (plausible.io/docs/csv-import, checked 8 November
// 2026): a zip of {table}_{YYYYMMDD}_{YYYYMMDD}.csv files, one row per day and
// value, read into daily totals in AnalyticsTrend's own labels.

const d = (iso: string) => new Date(`${iso}T00:00:00.000Z`);
const RANGE = "20240101_20240102";

function zip(files: Record<string, string>): Uint8Array {
    return zipSync(
        Object.fromEntries(Object.entries(files).map(([name, text]) => [name, strToU8(text)])),
    );
}

const FULL = {
    [`imported_visitors_${RANGE}.csv`]:
        "date,visitors,pageviews,bounces,visits,visit_duration\n2024-01-01,10,30,4,12,600\n2024-01-02,5,9,1,6,100\n",
    [`imported_sources_${RANGE}.csv`]:
        "date,source,referrer,utm_source,utm_medium,utm_campaign,utm_content,utm_term,pageviews,visitors,visits,visit_duration,bounces\n" +
        "2024-01-01,Google,,google,cpc,spring,,,10,4,5,200,1\n" +
        "2024-01-01,Hacker News,news.ycombinator.com,,,,,,6,2,2,40,1\n" +
        "2024-01-01,Hacker News,news.ycombinator.com/item,,,,,,3,1,1,10,0\n",
    [`imported_pages_${RANGE}.csv`]:
        'date,hostname,page,visits,visitors,pageviews\n2024-01-01,example.com,/,8,7,20\n2024-01-01,example.com,"/a,b",2,2,3\n2024-01-01,blog.example.com,/,1,1,1\n',
    [`imported_entry_pages_${RANGE}.csv`]:
        "date,entry_page,visitors,entrances,visit_duration,bounces,pageviews\n2024-01-01,/,7,8,500,3,20\n",
    [`imported_exit_pages_${RANGE}.csv`]:
        "date,exit_page,visitors,visit_duration,exits,bounces,pageviews\n2024-01-01,/,7,500,8,3,20\n",
    [`imported_custom_events_${RANGE}.csv`]:
        "date,name,link_url,path,visitors,events\n2024-01-01,Signup,,,2,3\n2024-01-01,Outbound Link: Click,https://x.com,,1,1\n",
    [`imported_locations_${RANGE}.csv`]:
        "date,country,region,city,visitors,visits,visit_duration,bounces,pageviews\n2024-01-01,CA,CA-ON,6167865,6,7,300,2,15\n2024-01-01,FR,,0,4,5,300,2,15\n",
    [`imported_devices_${RANGE}.csv`]:
        "date,device,visitors,visits,visit_duration,bounces,pageviews\n2024-01-01,Desktop,8,9,500,3,25\n2024-01-01,Mobile,2,3,100,1,5\n",
    [`imported_browsers_${RANGE}.csv`]:
        "date,browser,browser_version,visitors,visits,visit_duration,bounces,pageviews\n2024-01-01,Chrome,120.0,6,7,0,0,0\n2024-01-01,Chrome,119.0,1,1,0,0,0\n2024-01-01,Firefox,121.0,3,3,0,0,0\n",
    [`imported_operating_systems_${RANGE}.csv`]:
        "date,operating_system,operating_system_version,visitors,visits,visit_duration,bounces,pageviews\n2024-01-01,Mac,14,7,8,0,0,0\n",
    "README.txt": "not a table\n",
};

describe("parsePlausible", () => {
    it("has the upload limits the import page states", () => {
        expect(PLAUSIBLE_MAX_UPLOAD).toBe(50 * 1024 * 1024);
        expect(PLAUSIBLE_MAX_UNZIPPED).toBe(150 * 1024 * 1024);
    });

    it("reads a full export into daily totals in our labels", () => {
        const parsed = parsePlausible(zip(FULL));
        if (!parsed.ok) throw new Error(parsed.error);
        const row = (dimension: string, value: string, day = "2024-01-01") =>
            parsed.days.find(
                (each) =>
                    each.dimension === dimension &&
                    each.value === value &&
                    each.day.getTime() === d(day).getTime(),
            );

        expect(parsed.firstDay).toEqual(d("2024-01-01"));
        expect(parsed.lastDay).toEqual(d("2024-01-02"));
        expect(row("total", "")).toEqual({
            day: d("2024-01-01"),
            dimension: "total",
            value: "",
            visitors: 10,
            views: 30,
            visits: 12,
            bounces: 4,
            seconds: 600,
        });
        expect(row("total", "", "2024-01-02")?.visitors).toBe(5);
        expect(row("path", "/")).toMatchObject({ visitors: 8, views: 21 });
        expect(row("path", "/a,b")).toMatchObject({ visitors: 2, views: 3 });
        expect(row("entry", "/")).toMatchObject({
            visitors: 7,
            visits: 8,
            bounces: 3,
            seconds: 500,
        });
        expect(row("country", "CA")).toMatchObject({ visitors: 6, visits: 7 });
        expect(parsed.days.some((each) => each.dimension === "region")).toBe(false);
        expect(row("device", "desktop")).toMatchObject({ visitors: 8 });
        expect(row("browser", "Chrome")).toMatchObject({ visitors: 7 });
        expect(row("os", "macOS")).toMatchObject({ visitors: 7 });
        expect(row("source", "(direct)")).toBeUndefined();
        expect(parsed.hostnames).toEqual(["blog.example.com", "example.com"]);
        expect(parsed.events).toEqual(
            expect.arrayContaining([
                { day: d("2024-01-01"), name: "page_view", count: 30, visitors: 10 },
                { day: d("2024-01-01"), name: "Signup", count: 3, visitors: 2 },
                { day: d("2024-01-01"), name: "Outbound Link: Click", count: 1, visitors: 1 },
            ]),
        );
    });

    it("sums two source rows that read as one source", () => {
        const parsed = parsePlausible(zip(FULL));
        if (!parsed.ok) throw new Error(parsed.error);
        const referrals = parsed.days.filter(
            (each) => each.dimension === "referrer" && each.value === "news.ycombinator.com",
        );
        expect(referrals).toHaveLength(1);
        expect(referrals[0]).toMatchObject({ visitors: 3, visits: 3, bounces: 1, seconds: 50 });
        expect(
            parsed.days.find((each) => each.dimension === "campaign" && each.value === "spring"),
        ).toMatchObject({ visitors: 4 });
    });

    it("refuses a zip without Plausible's visitors table", () => {
        expect(parsePlausible(zip({ "notes.csv": "a,b\n1,2\n" }))).toEqual({
            ok: false,
            error: "importNotPlausible",
        });
    });

    it("refuses an export that would unzip past the limit, before inflating it", () => {
        expect(parsePlausible(zip(FULL), { maxUnzipped: 100 })).toEqual({
            ok: false,
            error: "importTooLarge",
        });
    });

    it("refuses bytes that are not a zip, or a broken CSV", () => {
        expect(parsePlausible(strToU8("not a zip"))).toEqual({
            ok: false,
            error: "importUnreadable",
        });
        expect(
            parsePlausible(
                zip({ [`imported_visitors_${RANGE}.csv`]: 'date,visitors\n2024-01-01,"10\n' }),
            ),
        ).toEqual({
            ok: false,
            error: "importUnreadable",
        });
    });
});
