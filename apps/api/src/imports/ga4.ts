import { isoDay } from "../analytics/scope.ts";
import { googleRequest, type GoogleTokens } from "./google.ts";
import {
    browserLabel,
    deviceLabel,
    languageLabel,
    osLabel,
    pathLabel,
    regionLabel,
    sourceLabels,
} from "./labels.ts";
import type { ImportDimension } from "./spans.ts";
import { DaySums, type DayRow, type EventRow } from "./store.ts";

// A GA4 property's daily totals, through the Data API's
// runReport, one unit per dimension. Bounces are sessions that were not
// engaged, seconds are engagement time, which is closest to AnalyticsTrend's
// visible time. Sources go through AnalyticsTrend's own labels, so the
// channel is ours rather than GA4's channel group.

export type Ga4Unit = { dimension: ImportDimension | "events"; ga: string[]; metrics: string[] };

const VISITS = ["activeUsers", "sessions", "engagedSessions", "userEngagementDuration"];
export const GA4_UNITS: readonly Ga4Unit[] = [
    {
        dimension: "total",
        ga: ["date"],
        metrics: [
            "activeUsers",
            "newUsers",
            "screenPageViews",
            "sessions",
            "engagedSessions",
            "userEngagementDuration",
        ],
    },
    { dimension: "path", ga: ["date", "pagePath"], metrics: ["screenPageViews", "activeUsers"] },
    { dimension: "entry", ga: ["date", "landingPage"], metrics: VISITS },
    // One unit for every source dimension: the channel, source, medium,
    // campaign, content, term and referring site all come from a session's
    // source and tags.
    {
        dimension: "source",
        ga: [
            "date",
            "sessionSource",
            "sessionMedium",
            "sessionCampaignName",
            "sessionManualAdContent",
            "sessionManualTerm",
        ],
        metrics: VISITS,
    },
    { dimension: "country", ga: ["date", "countryId"], metrics: ["activeUsers"] },
    { dimension: "region", ga: ["date", "countryId", "region"], metrics: ["activeUsers"] },
    { dimension: "browser", ga: ["date", "browser"], metrics: ["activeUsers"] },
    { dimension: "os", ga: ["date", "operatingSystem"], metrics: ["activeUsers"] },
    { dimension: "device", ga: ["date", "deviceCategory"], metrics: ["activeUsers"] },
    { dimension: "language", ga: ["date", "languageCode"], metrics: ["activeUsers"] },
    { dimension: "events", ga: ["date", "eventName"], metrics: ["eventCount", "activeUsers"] },
];

const DATA_URL = "https://analyticsdata.googleapis.com/v1beta/properties";
const DEFAULT_LIMIT = 100_000;

type Report = {
    rows?: { dimensionValues?: { value?: string }[]; metricValues?: { value?: string }[] }[];
    rowCount?: number;
    metadata?: { subjectToThresholding?: boolean };
};

const hostFilter = (hostname: string | null) =>
    hostname
        ? {
              dimensionFilter: {
                  filter: {
                      fieldName: "hostName",
                      stringFilter: { matchType: "EXACT", value: hostname },
                  },
              },
          }
        : {};

function dayOf(value: string): Date | null {
    const match = /^(\d{4})(\d{2})(\d{2})$/.exec(value);
    return match ? new Date(`${match[1]}-${match[2]}-${match[3]}T00:00:00.000Z`) : null;
}

const int = (value: string | undefined) => {
    const parsed = Number(value ?? 0);
    return Number.isFinite(parsed) ? Math.round(parsed) : 0;
};

/** One page of one unit's rows over the days, mapped to AnalyticsTrend's labels. */
export async function fetchUnit(
    tokens: GoogleTokens,
    input: {
        propertyId: string;
        hostname: string | null;
        unit: Ga4Unit;
        from: Date;
        to: Date;
        offset: number;
        limit?: number;
    },
    fetchImpl: typeof fetch = fetch,
): Promise<{ days: DayRow[]; events: EventRow[]; nextOffset: number | null; withheld: boolean }> {
    const limit = input.limit ?? DEFAULT_LIMIT;
    const report = (await googleRequest(
        tokens,
        `${DATA_URL}/${encodeURIComponent(input.propertyId)}:runReport`,
        {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({
                dateRanges: [{ startDate: isoDay(input.from), endDate: isoDay(input.to) }],
                dimensions: input.unit.ga.map((name) => ({ name })),
                metrics: input.unit.metrics.map((name) => ({ name })),
                limit,
                offset: input.offset,
                keepEmptyRows: false,
                ...hostFilter(input.hostname),
            }),
        },
        fetchImpl,
    )) as Report;

    const sums = new DaySums();
    const events = new Map<string, EventRow>();
    const rows = report.rows ?? [];
    for (const row of rows) {
        const dimensions = (row.dimensionValues ?? []).map((each) => each.value ?? "");
        const metrics = (row.metricValues ?? []).map((each) => each.value);
        const day = dayOf(dimensions[0] ?? "");
        if (!day) continue;
        mapRow(input.unit.dimension, day, dimensions.slice(1), metrics, sums, events);
    }

    const seen = input.offset + rows.length;
    return {
        days: sums.all(),
        events: [...events.values()],
        nextOffset: rows.length > 0 && seen < (report.rowCount ?? 0) ? seen : null,
        withheld: report.metadata?.subjectToThresholding === true,
    };
}

function mapRow(
    dimension: Ga4Unit["dimension"],
    day: Date,
    values: string[],
    metrics: (string | undefined)[],
    sums: DaySums,
    events: Map<string, EventRow>,
): void {
    const [first = "", second = ""] = values;
    const visits = () => {
        const [visitors, sessions, engaged, seconds] = metrics.map(int);
        return {
            visitors: visitors ?? 0,
            visits: sessions ?? 0,
            bounces: Math.max(0, (sessions ?? 0) - (engaged ?? 0)),
            seconds: seconds ?? 0,
        };
    };
    const users = int(metrics[0]);

    switch (dimension) {
        case "total": {
            const [visitors, newVisitors, views, sessions, engaged, seconds] = metrics.map(int);
            sums.add({
                day,
                dimension: "total",
                value: "",
                visitors: visitors ?? 0,
                newVisitors: newVisitors ?? 0,
                views: views ?? 0,
                visits: sessions ?? 0,
                bounces: Math.max(0, (sessions ?? 0) - (engaged ?? 0)),
                seconds: seconds ?? 0,
            });
            return;
        }
        case "path":
            sums.add({
                day,
                dimension: "path",
                value: pathLabel(first),
                views: int(metrics[0]),
                visitors: int(metrics[1]),
            });
            return;
        case "entry":
            sums.add({ day, dimension: "entry", value: pathLabel(first), ...visits() });
            return;
        case "source": {
            const [source, medium, campaign, content, term] = values;
            const referral = medium?.trim().toLowerCase() === "referral";
            const labels = sourceLabels({
                referrer: referral ? source : null,
                utmSource: referral ? null : source,
                utmMedium: referral ? null : medium,
                utmCampaign: campaign,
                utmContent: content,
                utmTerm: term,
            });
            const figures = visits();
            const each: [ImportDimension, string | null][] = [
                ["channel", labels.channel],
                ["source", labels.source],
                ["medium", labels.medium],
                ["campaign", labels.campaign],
                ["content", labels.content],
                ["term", labels.term],
                ["referrer", labels.referrer],
            ];
            for (const [name, value] of each)
                if (value) sums.add({ day, dimension: name, value, ...figures });
            return;
        }
        case "country": {
            const country = first.trim().toUpperCase();
            if (/^[A-Z]{2}$/.test(country))
                sums.add({ day, dimension: "country", value: country, visitors: users });
            return;
        }
        case "region": {
            const region = regionLabel(first, second);
            if (region) sums.add({ day, dimension: "region", value: region, visitors: users });
            return;
        }
        case "browser":
            sums.add({ day, dimension: "browser", value: browserLabel(first), visitors: users });
            return;
        case "os":
            sums.add({ day, dimension: "os", value: osLabel(first), visitors: users });
            return;
        case "device": {
            const device = deviceLabel(first);
            if (device) sums.add({ day, dimension: "device", value: device, visitors: users });
            return;
        }
        case "language": {
            const language = languageLabel(first);
            if (language)
                sums.add({ day, dimension: "language", value: language, visitors: users });
            return;
        }
        case "events": {
            const name = first.trim();
            if (!name) return;
            const key = `${day.getTime()}|${name}`;
            const held = events.get(key);
            const count = int(metrics[0]);
            const visitors = int(metrics[1]);
            if (held) {
                held.count += count;
                held.visitors = (held.visitors ?? 0) + visitors;
            } else events.set(key, { day, name, count, visitors });
            return;
        }
        default:
            return;
    }
}

/** The sites a property saw in the last 90 days, the busiest first. */
export async function listHostnames(
    tokens: GoogleTokens,
    propertyId: string,
    fetchImpl: typeof fetch = fetch,
): Promise<string[]> {
    const report = (await googleRequest(
        tokens,
        `${DATA_URL}/${encodeURIComponent(propertyId)}:runReport`,
        {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({
                dateRanges: [{ startDate: "90daysAgo", endDate: "today" }],
                dimensions: [{ name: "hostName" }],
                metrics: [{ name: "activeUsers" }],
                orderBys: [{ metric: { metricName: "activeUsers" }, desc: true }],
                limit: 50,
            }),
        },
        fetchImpl,
    )) as Report;
    return (report.rows ?? [])
        .map((row) => row.dimensionValues?.[0]?.value ?? "")
        .filter((name) => name && name !== "(not set)");
}
