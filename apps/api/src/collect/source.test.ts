import { describe, expect, it } from "vitest";
import type { Datasets } from "./datasets.ts";
import { AI_CHANNEL, isSpam, NOT_SET, pickBest, resolveSource } from "./source.ts";

const datasets: Datasets = {
    spam: new Set(["spam.example"]),
    sources: new Map([
        ["www.google.com", { name: "Google", channel: "Organic Search" }],
        // Keyed without the www, as the upstream dataset keys the real ones.
        ["facebook.com", { name: "Facebook", channel: "Social" }],
    ]),
};

const resolve = (props: Record<string, unknown>) => resolveSource(props, datasets);

describe("resolveSource", () => {
    it("prefers utm_source over a referrer", () => {
        // The tagged link is the one the site owner controls, so it is the more
        // deliberate statement of where the visit came from.
        expect(
            resolve({ $utm_source: "newsletter", $utm_medium: "email", $referrer: "facebook.com" }),
        ).toMatchObject({ source: "Newsletter", channel: "Email" });
    });

    it("consolidates spellings of one source, ignoring case", () => {
        // Without this, fb and facebook-ads are separate rows in a top ten that
        // only has room for one of them.
        for (const spelling of ["facebook", "Facebook", "fb", "facebook-ads"]) {
            expect(resolve({ $utm_source: spelling }).source).toBe("Facebook");
        }
    });

    it("carries the campaign through verbatim", () => {
        expect(resolve({ $utm_source: "x", $utm_campaign: "Spring Sale" }).campaign).toBe(
            "Spring Sale",
        );
    });

    it("takes ref when there is no utm_source", () => {
        expect(resolve({ $ref: "producthunt" }).source).toBe("Producthunt");
    });

    it("marks a click identifier as paid and names its network", () => {
        expect(resolve({ $click_id: "gclid" })).toMatchObject({
            source: "Google",
            channel: "Paid Search",
        });
        expect(resolve({ $click_id: "fbclid" })).toMatchObject({
            source: "Facebook",
            channel: "Paid Social",
        });
    });

    it("names YouTube for an ad clicked there, which Google Ads marks with a gclid too", () => {
        // The name is the referrer dataset's, so an ad and an ordinary link share a row.
        for (const host of ["youtube.com", "www.youtube.com", "m.youtube.com", "youtu.be"]) {
            expect(resolve({ $click_id: "gclid", $referrer: host })).toMatchObject({
                source: "Youtube",
                channel: "Paid Social",
                referrer: host,
            });
        }
    });

    it("keeps Google for a gclid from anywhere else, and a click identifier of another network", () => {
        expect(resolve({ $click_id: "gclid", $referrer: "www.google.com" })).toMatchObject({
            source: "Google",
            channel: "Paid Search",
        });
        expect(resolve({ $click_id: "gclid", $referrer: "notyoutube.com" }).source).toBe("Google");
        expect(resolve({ $click_id: "msclkid", $referrer: "youtube.com" }).source).toBe(
            "Microsoft",
        );
    });

    it("prefers a tagged link over a YouTube ad's click identifier", () => {
        expect(
            resolve({
                $utm_source: "youtube",
                $utm_medium: "paid-social",
                $utm_campaign: "intro",
                $click_id: "gclid",
                $referrer: "youtube.com",
            }),
        ).toMatchObject({ source: "Youtube", channel: "Paid Social", campaign: "intro" });
    });

    it("maps a known referrer hostname to its canonical name and channel", () => {
        expect(resolve({ $referrer: "www.google.com" })).toMatchObject({
            source: "Google",
            channel: "Organic Search",
        });
    });

    it("finds a host the dataset keys without the www", () => {
        // Referrers arrive with a www far more often than not, while the upstream
        // dataset keys the bare domain. Without this fallback the largest sources
        // on the internet land in the Referral bucket under a raw hostname.
        expect(resolve({ $referrer: "www.facebook.com" })).toMatchObject({
            source: "Facebook",
            channel: "Social",
        });
    });

    it("falls back to the raw hostname and Referral for an unknown host", () => {
        // Also what every source looks like on a checkout with no datasets.
        expect(resolve({ $referrer: "someblog.example" })).toMatchObject({
            source: "someblog.example",
            channel: "Referral",
        });
    });

    it("ignores reserved props that are not strings", () => {
        // A broken or hostile client. These values land in indexed columns.
        expect(resolve({ $referrer: { evil: true } }).source).toBeNull();
        expect(resolve({ $utm_source: 42 }).source).toBeNull();
    });

    it("truncates an over-long value rather than storing it", () => {
        expect(resolve({ $utm_source: "a", $utm_campaign: "x".repeat(500) }).campaign).toHaveLength(
            64,
        );
    });
});

describe("isSpam", () => {
    it("detects a blocklisted referrer", () => {
        expect(isSpam({ $referrer: "spam.example" }, datasets)).toBe(true);
    });

    it("matches the blocklist regardless of case or a www prefix", () => {
        expect(isSpam({ $referrer: "WWW.Spam.Example" }, datasets)).toBe(true);
    });

    it("passes an ordinary referrer", () => {
        expect(isSpam({ $referrer: "www.google.com" }, datasets)).toBe(false);
    });

    it("passes an event with no referrer", () => {
        expect(isSpam({}, datasets)).toBe(false);
        expect(isSpam(undefined, datasets)).toBe(false);
    });
});

describe("resolveSource, direct and (not set)", () => {
    it("is (not set) when the event says nothing at all", () => {
        expect(resolve({})).toEqual(NOT_SET);
    });

    it("is (not set) for an event from a client without capture", () => {
        // 0.1.x, or autoCapture off. We know nothing, and must not claim Direct:
        // counting these as Direct would swell it with every customer still on an
        // old SDK.
        expect(resolveSource(undefined, datasets)).toEqual(NOT_SET);
    });

    it("is (direct) when capture is on and nothing points elsewhere", () => {
        // With capture on the SDK always sends $path, which is what tells a
        // genuinely direct visit from one we know nothing about.
        expect(resolve({ $path: "/" })).toEqual({
            source: "(direct)",
            channel: "Direct",
            campaign: null,
            medium: null,
            content: null,
            term: null,
            referrer: null,
        });
    });

    it("still resolves a real source when $path is absent", () => {
        expect(resolve({ $referrer: "www.google.com" }).source).toBe("Google");
    });

    it("ignores a tag that reuses one of the report's reserved labels", () => {
        // utm_source=(other) stored as a source would collide with the rollup's
        // fold row and fail that day's upsert.
        expect(resolve({ $path: "/", $utm_source: "(other)" }).source).toBe("(direct)");
        expect(
            resolve({ $path: "/", $utm_source: "a", $utm_campaign: "(Other)" }).campaign,
        ).toBeNull();
    });
});

describe("pickBest", () => {
    const google = {
        source: "Google",
        channel: "Organic Search",
        campaign: null,
        medium: null,
        content: null,
        term: null,
        referrer: null,
    };
    const reddit = {
        source: "Reddit",
        channel: "Social",
        campaign: null,
        medium: null,
        content: null,
        term: null,
        referrer: null,
    };
    const direct = {
        source: "(direct)",
        channel: "Direct",
        campaign: null,
        medium: null,
        content: null,
        term: null,
        referrer: null,
    };

    it("is (not set) for nothing", () => {
        expect(pickBest([])).toEqual(NOT_SET);
    });

    it("prefers a real source over (direct), and (direct) over (not set)", () => {
        expect(pickBest([NOT_SET, direct])).toEqual(direct);
        expect(pickBest([direct, NOT_SET, reddit])).toEqual(reddit);
    });

    it("keeps the earliest of equal rank", () => {
        expect(pickBest([google, reddit])).toEqual(google);
    });
});

describe("resolveSource, AI assistants", () => {
    it("names an assistant from its referrer, with or without www", () => {
        for (const [host, name] of [
            ["chatgpt.com", "ChatGPT"],
            ["www.chatgpt.com", "ChatGPT"],
            ["claude.ai", "Claude"],
            ["gemini.google.com", "Gemini"],
        ]) {
            expect(resolve({ $referrer: host })).toMatchObject({
                source: name,
                channel: AI_CHANNEL,
            });
        }
    });

    it("is checked before the hostname dataset", () => {
        const withDataset: Datasets = {
            spam: new Set(),
            sources: new Map([["chatgpt.com", { name: "Chatgpt", channel: "Referral" }]]),
        };
        expect(resolveSource({ $referrer: "chatgpt.com" }, withDataset)).toMatchObject({
            source: "ChatGPT",
            channel: AI_CHANNEL,
        });
    });

    it("names an assistant from a tagged link, whatever the medium says", () => {
        // ChatGPT adds utm_source=chatgpt.com to the links it shows.
        expect(
            resolve({ $utm_source: "chatgpt.com", $utm_medium: "referral", $utm_campaign: "x" }),
        ).toEqual({
            source: "ChatGPT",
            channel: AI_CHANNEL,
            campaign: "x",
            medium: "referral",
            content: null,
            term: null,
            referrer: null,
        });
        expect(resolve({ $ref: "www.perplexity.ai" })).toMatchObject({
            source: "Perplexity",
            channel: AI_CHANNEL,
        });
    });
});

describe("resolveSource, the referrer", () => {
    it("keeps the referrer, lower-cased, with the source it decided", () => {
        expect(resolve({ $referrer: "WWW.Google.com" })).toMatchObject({
            source: "Google",
            referrer: "www.google.com",
        });
        expect(resolve({ $referrer: "blog.example" })).toMatchObject({
            source: "blog.example",
            referrer: "blog.example",
        });
    });

    it("keeps the referrer of a tagged visit", () => {
        expect(resolve({ $utm_source: "newsletter", $referrer: "mail.example" })).toMatchObject({
            source: "Newsletter",
            referrer: "mail.example",
        });
    });

    it("never keeps a reserved label as the referrer", () => {
        expect(resolve({ $referrer: "(other)", $path: "/" }).referrer).toBeNull();
    });

    it("is null when no referrer was sent", () => {
        expect(resolve({ $path: "/" }).referrer).toBeNull();
        expect(resolve({ $utm_source: "newsletter" }).referrer).toBeNull();
        expect(NOT_SET.referrer).toBeNull();
    });

    it("travels with the winner in pickBest", () => {
        const direct = resolve({ $path: "/" });
        const referred = resolve({ $referrer: "facebook.com", $path: "/" });
        expect(pickBest([direct, referred]).referrer).toBe("facebook.com");
    });
});

// Sources groups by medium, content and term as well as campaign: each is kept as the link was tagged, like the campaign, and
// travels with the source that came with it.
describe("resolveSource, the other campaign tags", () => {
    it("keeps the medium, content and term of a tagged link as they were written", () => {
        expect(
            resolve({
                $utm_source: "newsletter",
                $utm_medium: "Email",
                $utm_campaign: "autumn",
                $utm_content: "header-button",
                $utm_term: "recipes",
            }),
        ).toMatchObject({
            source: "Newsletter",
            channel: "Email",
            campaign: "autumn",
            medium: "Email",
            content: "header-button",
            term: "recipes",
        });
    });

    it("keeps them whichever way the source was decided", () => {
        expect(resolve({ $referrer: "www.google.com", $utm_term: "soup" })).toMatchObject({
            source: "Google",
            term: "soup",
        });
        expect(resolve({ $path: "/", $utm_content: "qr" })).toMatchObject({
            source: "(direct)",
            content: "qr",
        });
    });

    it("bounds them, and ignores a reserved label", () => {
        expect(resolve({ $utm_source: "a", $utm_term: "x".repeat(500) }).term).toHaveLength(64);
        expect(
            resolve({ $utm_source: "a", $utm_medium: "(not set)", $utm_content: "(other)" }),
        ).toMatchObject({ medium: null, content: null });
    });

    it("are empty when nothing was tagged", () => {
        expect(NOT_SET).toMatchObject({ medium: null, content: null, term: null });
        expect(resolve({ $referrer: "facebook.com" })).toMatchObject({
            medium: null,
            content: null,
            term: null,
        });
    });
});
