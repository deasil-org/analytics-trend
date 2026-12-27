import { LIMITS } from "@analyticstrend/event-schema";
import type { Datasets } from "./datasets.ts";

// The conclusions the SDK deliberately does not draw. Normalization happens
// here, at ingest, and is therefore final: a mapping added next month will not
// repair rows already written, and once those rows pass the 90-day prune the
// raw referrer is gone and the repair is impossible. That trade was made
// knowingly, in exchange for trivial reads, no
// per-read mapping cost, and one place where the rules can be tested against
// the datasets.

export type Resolution = {
    source: string | null;
    channel: string | null;
    campaign: string | null;
    // The link's other campaign tags, as it was tagged.
    // They come with the source, as the campaign does, so a visitor-day never
    // holds one link's term beside another's source.
    medium: string | null;
    content: string | null;
    term: string | null;
    // The referring hostname of the event this came from, lower-cased, so the
    // visitor-day stores the site that went with its source.
    referrer: string | null;
};

export const DIRECT_SOURCE = "(direct)";
export const DIRECT_CHANNEL = "Direct";

// Nothing known about the visit. Kept apart from Direct: a client that
// predates capture, or has it switched off, tells us nothing, and counting it
// as Direct would swell Direct with every customer still on an old SDK. The
// report shows it as "(not set)", as Google does.
export const NOT_SET: Resolution = {
    source: null,
    channel: null,
    campaign: null,
    medium: null,
    content: null,
    term: null,
    referrer: null,
};

// Labels the report uses for rows that are not sources. A tagged value equal
// to one of them is ignored rather than stored: utm_source=(other) would
// otherwise become a source that collides with the rollup's fold row, and
// the upsert for that whole day would fail.
export const RESERVED_LABELS = new Set(["(direct)", "(not set)", "(other)"]);

/**
 * How much a stored source knows: nothing, that the visit was direct, or where
 * it came from. A visitor-day's source is only ever replaced by a higher rank.
 */
export function sourceRank(source: string | null): 0 | 1 | 2 {
    if (source === null) return 0;
    return source === DIRECT_SOURCE ? 1 : 2;
}

/**
 * The earliest resolution of the highest rank — how one day's events, in
 * timestamp order, become that visitor-day's one source.
 */
export function pickBest(resolutions: Resolution[]): Resolution {
    let best = NOT_SET;
    for (const candidate of resolutions) {
        if (sourceRank(candidate.source) > sourceRank(best.source)) best = candidate;
    }
    return best;
}

const CHANNELS = {
    organicSearch: "Organic Search",
    paidSearch: "Paid Search",
    social: "Social",
    paidSocial: "Paid Social",
    email: "Email",
    referral: "Referral",
} as const;

export const AI_CHANNEL = "AI Assistants";

// AI assistants, ours rather than the public dataset's: it files them under
// Referral, and they are a channel people now ask about on its own. Checked
// before the dataset. Adding one is one line.
const AI_ASSISTANTS = new Map<string, string>([
    ["chatgpt.com", "ChatGPT"],
    ["chat.openai.com", "ChatGPT"],
    ["claude.ai", "Claude"],
    ["perplexity.ai", "Perplexity"],
    ["gemini.google.com", "Gemini"],
    ["copilot.microsoft.com", "Copilot"],
    ["chat.deepseek.com", "DeepSeek"],
    ["grok.com", "Grok"],
    ["meta.ai", "Meta AI"],
    ["chat.mistral.ai", "Mistral"],
]);

function assistantOf(host: string): string | undefined {
    return hostKeys(host)
        .map((key) => AI_ASSISTANTS.get(key))
        .find((name) => name !== undefined);
}

// utm_medium is free text in practice, so this covers the values that actually
// turn up rather than a specification. Anything unrecognised falls through to
// Referral, which is honest: we know a campaign brought them, not how.
const MEDIUM_CHANNELS = new Map<string, string>([
    ["cpc", CHANNELS.paidSearch],
    ["ppc", CHANNELS.paidSearch],
    ["paid", CHANNELS.paidSearch],
    ["paidsearch", CHANNELS.paidSearch],
    ["paid-search", CHANNELS.paidSearch],
    ["email", CHANNELS.email],
    ["newsletter", CHANNELS.email],
    ["social", CHANNELS.social],
    ["social-network", CHANNELS.social],
    ["paidsocial", CHANNELS.paidSocial],
    ["paid-social", CHANNELS.paidSocial],
    ["organic", CHANNELS.organicSearch],
    ["referral", CHANNELS.referral],
]);

const CLICK_ID_SOURCES = new Map<string, { name: string; channel: string }>([
    ["gclid", { name: "Google", channel: CHANNELS.paidSearch }],
    ["msclkid", { name: "Microsoft", channel: CHANNELS.paidSearch }],
    ["fbclid", { name: "Facebook", channel: CHANNELS.paidSocial }],
]);

// Google Ads puts the same gclid on a click from a YouTube ad as on one from a
// search, so the referrer is what tells them apart. Named and filed as the
// referrer dataset has YouTube, so its ads and its ordinary links are one source.
const YOUTUBE_HOSTS = new Set(["youtube.com", "m.youtube.com", "youtu.be"]);
const YOUTUBE_ADS = { name: "Youtube", channel: CHANNELS.paidSocial };

function paidSourceOf(
    clickId: string | undefined,
    referrer: string | undefined,
): { name: string; channel: string } | undefined {
    if (!clickId) return undefined;
    if (
        clickId === "gclid" &&
        referrer &&
        hostKeys(referrer).some((key) => YOUTUBE_HOSTS.has(key))
    ) {
        return YOUTUBE_ADS;
    }
    return CLICK_ID_SOURCES.get(clickId);
}

// Spellings of one source that must not become separate rows. The names on the
// right deliberately match the vocabulary of the hostname dataset, so that a
// visit tagged utm_source=fb and a visit referred by facebook.com land on the
// same row rather than two that look like different networks.
const ALIASES = new Map<string, string>([
    ["fb", "Facebook"],
    ["facebook", "Facebook"],
    ["facebook-ads", "Facebook"],
    ["ig", "Instagram"],
    ["instagram", "Instagram"],
    ["twitter", "Twitter"],
    ["google", "Google"],
    ["google-ads", "Google"],
    ["adwords", "Google"],
    ["newsletter", "Newsletter"],
    ["email", "Newsletter"],
]);

// Reserved props arrive over the network. A client that is broken, out of date
// or hostile can send anything at all, and these values land in indexed
// columns — so nothing here trusts a type or a length.
function label(value: unknown): string | undefined {
    const text = str(value);
    return text !== undefined && RESERVED_LABELS.has(text.toLowerCase()) ? undefined : text;
}

function str(value: unknown): string | undefined {
    if (typeof value !== "string" || value.length === 0) return undefined;
    return value.slice(0, LIMITS.MAX_CAPTURED_VALUE_LENGTH);
}

function canonical(raw: string): string {
    const key = raw.toLowerCase();
    return ALIASES.get(key) ?? raw.charAt(0).toUpperCase() + raw.slice(1);
}

// Referrers arrive with a www far more often than not, while the upstream
// datasets key the bare domain. Looking up both is the difference between
// Facebook being a named source and being a raw hostname in the Referral
// bucket.
function hostKeys(host: string): string[] {
    const lower = host.toLowerCase();
    return lower.startsWith("www.") ? [lower, lower.slice(4)] : [lower, `www.${lower}`];
}

export function isSpam(props: Record<string, unknown> | undefined, datasets: Datasets): boolean {
    const referrer = str(props?.$referrer);
    if (referrer === undefined) return false;
    return hostKeys(referrer).some((key) => datasets.spam.has(key));
}

/**
 * Turns one event's captured observations into a source, channel and
 * campaign. With no observation it is (direct) when capture was on, and
 * (not set) — all nulls — when it was not, which is also what an event from a
 * pre-0.2.0 SDK yields.
 */
export function resolveSource(
    props: Record<string, unknown> | undefined,
    datasets: Datasets,
): Resolution {
    if (!props) return NOT_SET;

    const tags = {
        campaign: label(props.$utm_campaign) ?? null,
        medium: label(props.$utm_medium) ?? null,
        content: label(props.$utm_content) ?? null,
        term: label(props.$utm_term) ?? null,
    };
    const medium = str(props.$utm_medium)?.toLowerCase();
    const mediumChannel = medium ? MEDIUM_CHANNELS.get(medium) : undefined;

    // The tagged link first: it is the one the site owner controls, and so the
    // more deliberate statement of where a visit came from than whatever the
    // browser happened to report.
    const referrer = str(props.$referrer);
    // Kept on the visitor-day, so a reserved label is never one.
    const referrerKey = label(props.$referrer)?.toLowerCase() ?? null;

    const tagged = label(props.$utm_source) ?? label(props.$ref);
    if (tagged) {
        // ChatGPT tags the links it shows with utm_source=chatgpt.com, which
        // names the assistant more surely than any medium could.
        const assistant = assistantOf(tagged);
        if (assistant)
            return { source: assistant, channel: AI_CHANNEL, ...tags, referrer: referrerKey };
        return {
            source: canonical(tagged),
            channel: mediumChannel ?? CHANNELS.referral,
            ...tags,
            referrer: referrerKey,
        };
    }

    const paid = paidSourceOf(str(props.$click_id), referrer);
    if (paid) {
        return { source: paid.name, channel: paid.channel, ...tags, referrer: referrerKey };
    }

    if (referrer) {
        const assistant = assistantOf(referrer);
        if (assistant)
            return { source: assistant, channel: AI_CHANNEL, ...tags, referrer: referrerKey };
        const known = hostKeys(referrer)
            .map((key) => datasets.sources.get(key))
            .find((entry) => entry !== undefined);
        // An unknown host keeps its hostname. Honest, and it is also what every
        // source looks like on a checkout where the datasets were never fetched.
        return {
            source: known?.name ?? referrer,
            channel: known?.channel ?? CHANNELS.referral,
            ...tags,
            referrer: referrerKey,
        };
    }

    // No observation. With capture on the SDK always sends $path, so its
    // presence is what tells a genuinely direct visit from one we know nothing
    // about.
    if (typeof props.$path !== "string") return NOT_SET;
    return { source: DIRECT_SOURCE, channel: DIRECT_CHANNEL, ...tags, referrer: null };
}
