import { LIMITS } from "@analyticstrend/event-schema";
import { sharedDatasets, type Datasets } from "../collect/datasets.ts";
import { LANGUAGES } from "../collect/language.ts";
import { listedRegion } from "../collect/regions.ts";
import { DIRECT_CHANNEL, DIRECT_SOURCE, resolveSource } from "../collect/source.ts";

// Imported values in the collector's own words. Sources go
// through the collector's own resolution, so an imported Google is the Google
// a visit stores; regions only by the names collect/regions.ts lists
// (privacy promise 1.3: never a town); browsers and systems onto the
// collector's families, anything else "Other", as the collector files it.

export type SourceLabels = {
    channel: string;
    source: string;
    medium: string | null;
    campaign: string | null;
    content: string | null;
    term: string | null;
    referrer: string | null;
};

const NOT_SET = "(not set)";
// A source tool's placeholders, "(not set)", "(none)", GA4's "(organic)" or
// "(direct)", are no value at all.
const clean = (value: string | null | undefined) => {
    const trimmed = value?.trim();
    return trimmed && !/^\(.*\)$/.test(trimmed) ? trimmed : undefined;
};

// The collector's source names, by name, for a source that arrives as a name
// (Plausible's "Google") rather than as a referrer or a tag.
const byName = new WeakMap<Datasets, Map<string, { name: string; channel: string }>>();
function knownByName(
    name: string,
    datasets: Datasets,
): { name: string; channel: string } | undefined {
    let names = byName.get(datasets);
    if (!names) {
        names = new Map();
        for (const entry of datasets.sources.values()) {
            if (!names.has(entry.name.toLowerCase())) names.set(entry.name.toLowerCase(), entry);
        }
        byName.set(datasets, names);
    }
    return names.get(name.toLowerCase());
}

/**
 * How a landing with this referrer and these tags reads in AnalyticsTrend.
 * `name` is a source as another tool names it, used only when there is no
 * referrer and no tag: a name the collector knows takes its channel, any
 * other reads as a referral from that name.
 */
export function sourceLabels(
    input: {
        name?: string | null;
        referrer?: string | null;
        utmSource?: string | null;
        utmMedium?: string | null;
        utmCampaign?: string | null;
        utmContent?: string | null;
        utmTerm?: string | null;
    },
    datasets: Datasets = sharedDatasets(),
): SourceLabels {
    const referrer = clean(input.referrer);
    const props: Record<string, unknown> = {};
    // As the SDK sends it: the referring site's hostname alone.
    const host = referrer
        ?.replace(/^[a-z]+:\/\//i, "")
        .split(/[/?#]/)[0]
        ?.toLowerCase();
    if (host) props.$referrer = host;
    const tags = {
        $utm_source: input.utmSource,
        $utm_medium: input.utmMedium,
        $utm_campaign: input.utmCampaign,
        $utm_content: input.utmContent,
        $utm_term: input.utmTerm,
    };
    for (const [key, value] of Object.entries(tags)) {
        const tag = clean(value);
        if (tag) props[key] = tag;
    }
    const named = clean(input.name);
    if (Object.keys(props).length === 0 && named) {
        const known = knownByName(named, datasets);
        return {
            channel: known?.channel ?? "Referral",
            source: known?.name ?? named,
            medium: null,
            campaign: null,
            content: null,
            term: null,
            referrer: null,
        };
    }
    const resolved = resolveSource(props, datasets);
    return {
        channel: resolved.channel ?? (resolved.source ? NOT_SET : DIRECT_CHANNEL),
        source: resolved.source ?? DIRECT_SOURCE,
        medium: resolved.medium,
        campaign: resolved.campaign,
        content: resolved.content,
        term: resolved.term,
        referrer: resolved.referrer,
    };
}

/** A region by the name collect/regions.ts stores for it, or null when not listed. */
export function regionLabel(countryIso2: string, name: string): string | null {
    return listedRegion(countryIso2.toUpperCase(), name.trim()) ?? null;
}

export function deviceLabel(raw: string): "desktop" | "mobile" | "tablet" | null {
    const value = raw.trim().toLowerCase();
    return value === "desktop" || value === "mobile" || value === "tablet" ? value : null;
}

// Checked in order, first match wins: the collector's browser families.
const BROWSERS: [RegExp, string][] = [
    [/edge/i, "Edge"],
    [/opera/i, "Opera"],
    [/samsung/i, "Samsung Internet"],
    [/yandex/i, "Yandex"],
    [/vivaldi/i, "Vivaldi"],
    [/whale/i, "Whale"],
    [/uc ?browser/i, "UC Browser"],
    [/duckduckgo/i, "DuckDuckGo"],
    [/brave/i, "Brave"],
    [/firefox/i, "Firefox"],
    [/chrome|chromium/i, "Chrome"],
    [/safari/i, "Safari"],
];

export function browserLabel(raw: string): string {
    return BROWSERS.find(([pattern]) => pattern.test(raw))?.[1] ?? "Other";
}

const SYSTEMS: [RegExp, string][] = [
    [/ipados/i, "iPadOS"],
    [/^ios$|iphone|ipod/i, "iOS"],
    [/android/i, "Android"],
    [/chrome ?os/i, "ChromeOS"],
    [/windows/i, "Windows"],
    [/mac/i, "macOS"],
    [/linux|ubuntu|fedora|debian/i, "Linux"],
];

export function osLabel(raw: string): string {
    return SYSTEMS.find(([pattern]) => pattern.test(raw.trim()))?.[1] ?? "Other";
}

/** The primary language of a tag such as pt-br, when the collector would keep it. */
export function languageLabel(code: string): string | null {
    const primary = code.trim().toLowerCase().split(/[-_]/)[0] ?? "";
    return LANGUAGES.has(primary) ? primary : null;
}

/** A path as the rollup files it: from "/", clipped, or (not set). */
export function pathLabel(raw: string): string {
    return raw.startsWith("/") ? raw.slice(0, LIMITS.MAX_CAPTURED_PATH_LENGTH) : NOT_SET;
}
