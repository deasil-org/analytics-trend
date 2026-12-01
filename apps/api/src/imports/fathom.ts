import { isoDay } from "../analytics/scope.ts";
import { REQUEST_TIMEOUT_MS } from "./google.ts";
import {
    browserLabel,
    deviceLabel,
    osLabel,
    pathLabel,
    regionLabel,
    sourceLabels,
} from "./labels.ts";
import type { ImportDimension } from "./spans.ts";
import { DaySums, type DayRow, type EventRow } from "./store.ts";

// A Fathom site's daily totals (Fathom's API reference, checked
// 8 November 2026), read with a token the person pastes, sealed while the
// import runs and never logged. The aggregation endpoint has no paging: an
// answer of 1,000 rows may be cut, and the job asks again over fewer days.
// Every request counts toward the person's Fathom pageviews.

const API = "https://api.usefathom.com/v1";
const ROW_LIMIT = 1000;
const DEFAULT_WAIT_MS = 60_000;
const PAGEVIEW_AGGREGATES = "visits,uniques,pageviews,avg_duration,bounce_rate";

export type FathomUnit = { dimension: ImportDimension; grouping: string | null };
export const FATHOM_UNITS: readonly FathomUnit[] = [
    { dimension: "total", grouping: null },
    { dimension: "path", grouping: "pathname" },
    { dimension: "entry", grouping: "entry_page" },
    // One unit for every source dimension, as for GA4.
    {
        dimension: "source",
        grouping: "referrer_hostname,utm_source,utm_medium,utm_campaign,utm_content,utm_term",
    },
    { dimension: "country", grouping: "country_code" },
    { dimension: "region", grouping: "country_code,region" },
    { dimension: "browser", grouping: "browser" },
    { dimension: "os", grouping: "operating_system" },
    { dimension: "device", grouping: "device_type" },
];

export class FathomError extends Error {
    constructor(
        readonly kind: "auth" | "quota" | "other",
        readonly status: number,
        readonly retryAfterMs?: number,
    ) {
        super(`fathom ${kind} ${status}`);
    }
}

async function request(
    token: string,
    path: string,
    params: Record<string, string>,
    fetchImpl: typeof fetch,
): Promise<unknown> {
    const url = new URL(`${API}${path}`);
    for (const [key, value] of Object.entries(params)) url.searchParams.set(key, value);
    const response = await fetchImpl(url, {
        headers: { authorization: `Bearer ${token}`, accept: "application/json" },
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
    if (response.status === 401 || response.status === 403)
        throw new FathomError("auth", response.status);
    if (response.status === 429) {
        const seconds = Number(response.headers.get("retry-after"));
        throw new FathomError(
            "quota",
            429,
            Number.isFinite(seconds) && seconds > 0 ? seconds * 1000 : DEFAULT_WAIT_MS,
        );
    }
    if (!response.ok) throw new FathomError("other", response.status);
    return response.json();
}

async function list(
    token: string,
    path: string,
    fetchImpl: typeof fetch,
): Promise<{ id: string; name: string }[]> {
    const all: { id: string; name: string }[] = [];
    let after: string | undefined;
    for (;;) {
        const page = (await request(
            token,
            path,
            { limit: "100", ...(after ? { starting_after: after } : {}) },
            fetchImpl,
        )) as {
            has_more?: boolean;
            data?: { id?: string; name?: string }[];
        };
        const data = page.data ?? [];
        for (const each of data) if (each.id) all.push({ id: each.id, name: each.name ?? each.id });
        if (!page.has_more || data.length === 0) return all;
        after = data[data.length - 1]?.id;
    }
}

export function listFathomSites(
    token: string,
    fetchImpl: typeof fetch = fetch,
): Promise<{ id: string; name: string }[]> {
    return list(token, "/sites", fetchImpl);
}

export async function listFathomEvents(
    token: string,
    siteId: string,
    fetchImpl: typeof fetch = fetch,
): Promise<string[]> {
    return (await list(token, `/sites/${encodeURIComponent(siteId)}/events`, fetchImpl)).map(
        (event) => event.name,
    );
}

const num = (value: unknown) => {
    const parsed = Number(value ?? 0);
    return Number.isFinite(parsed) ? parsed : 0;
};
const text = (value: unknown) =>
    typeof value === "string" ? value : value === null || value === undefined ? "" : String(value);
const dayOf = (value: unknown) => {
    const match = /^(\d{4}-\d{2}-\d{2})/.exec(text(value));
    return match ? new Date(`${match[1]}T00:00:00.000Z`) : null;
};
const window = (from: Date, to: Date) => ({
    date_from: `${isoDay(from)} 00:00:00`,
    date_to: `${isoDay(to)} 23:59:59`,
});

/** One unit's daily rows over the days, and whether the answer may have been cut. */
export async function fetchFathomUnit(
    token: string,
    input: { siteId: string; unit: FathomUnit; from: Date; to: Date },
    fetchImpl: typeof fetch = fetch,
): Promise<{ days: DayRow[]; events: EventRow[]; tooMany: boolean }> {
    const rows = (await request(
        token,
        "/aggregations",
        {
            entity: "pageview",
            entity_id: input.siteId,
            aggregates: PAGEVIEW_AGGREGATES,
            date_grouping: "day",
            ...(input.unit.grouping ? { field_grouping: input.unit.grouping } : {}),
            ...window(input.from, input.to),
            limit: String(ROW_LIMIT),
        },
        fetchImpl,
    )) as Record<string, unknown>[];

    const sums = new DaySums();
    // The total's page views are also the day's page_view events, as a page
    // view is an event in AnalyticsTrend (and in GA4 and Plausible's exports).
    const events: EventRow[] = [];
    for (const row of Array.isArray(rows) ? rows : []) {
        const day = dayOf(row.date);
        if (!day) continue;
        mapRow(input.unit.dimension, day, row, sums);
        if (input.unit.dimension === "total")
            events.push({
                day,
                name: "page_view",
                count: num(row.pageviews),
                visitors: num(row.uniques),
            });
    }
    return { days: sums.all(), events, tooMany: Array.isArray(rows) && rows.length >= ROW_LIMIT };
}

function mapRow(
    dimension: ImportDimension,
    day: Date,
    row: Record<string, unknown>,
    sums: DaySums,
): void {
    const visits = num(row.visits);
    // Fathom gives the bounce rate as a fraction; a percentage is read as one.
    const rate = num(row.bounce_rate);
    const figures = {
        visitors: num(row.uniques),
        visits,
        bounces: Math.round(visits * (rate > 1 ? rate / 100 : rate)),
        seconds: Math.round(visits * num(row.avg_duration)),
    };
    switch (dimension) {
        case "total":
            sums.add({ day, dimension: "total", value: "", views: num(row.pageviews), ...figures });
            return;
        case "path":
            sums.add({
                day,
                dimension: "path",
                value: pathLabel(text(row.pathname)),
                visitors: num(row.uniques),
                views: num(row.pageviews),
            });
            return;
        case "entry":
            sums.add({
                day,
                dimension: "entry",
                value: pathLabel(text(row.entry_page)),
                ...figures,
            });
            return;
        case "source": {
            const labels = sourceLabels({
                referrer: text(row.referrer_hostname),
                utmSource: text(row.utm_source),
                utmMedium: text(row.utm_medium),
                utmCampaign: text(row.utm_campaign),
                utmContent: text(row.utm_content),
                utmTerm: text(row.utm_term),
            });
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
            const country = text(row.country_code).trim().toUpperCase();
            if (/^[A-Z]{2}$/.test(country))
                sums.add({ day, dimension: "country", value: country, visitors: figures.visitors });
            return;
        }
        case "region": {
            const region = regionLabel(text(row.country_code), text(row.region));
            if (region)
                sums.add({ day, dimension: "region", value: region, visitors: figures.visitors });
            return;
        }
        case "browser":
            sums.add({
                day,
                dimension: "browser",
                value: browserLabel(text(row.browser)),
                visitors: figures.visitors,
            });
            return;
        case "os":
            sums.add({
                day,
                dimension: "os",
                value: osLabel(text(row.operating_system)),
                visitors: figures.visitors,
            });
            return;
        case "device": {
            const device = deviceLabel(text(row.device_type));
            if (device)
                sums.add({ day, dimension: "device", value: device, visitors: figures.visitors });
            return;
        }
        default:
            return;
    }
}

/** One event's daily completions and unique completions. */
export async function fetchFathomEvent(
    token: string,
    input: { siteId: string; name: string; from: Date; to: Date },
    fetchImpl: typeof fetch = fetch,
): Promise<EventRow[]> {
    const rows = (await request(
        token,
        "/aggregations",
        {
            entity: "event",
            site_id: input.siteId,
            entity_name: input.name,
            aggregates: "conversions,unique_conversions",
            date_grouping: "day",
            ...window(input.from, input.to),
        },
        fetchImpl,
    )) as Record<string, unknown>[];
    const events: EventRow[] = [];
    for (const row of Array.isArray(rows) ? rows : []) {
        const day = dayOf(row.date);
        if (day)
            events.push({
                day,
                name: input.name,
                count: num(row.conversions),
                visitors: num(row.unique_conversions),
            });
    }
    return events;
}
