import { LIMITS } from "@analyticstrend/event-schema";
import { describe, expect, it } from "vitest";
import { sharedDatasets } from "../collect/datasets.ts";
import { resolveSource } from "../collect/source.ts";
import {
    browserLabel,
    deviceLabel,
    languageLabel,
    osLabel,
    pathLabel,
    regionLabel,
    sourceLabels,
} from "./labels.ts";

// Imported values in the collector's own words, so an
// imported Google reads as the Google the collector stores, and nothing the
// collector would refuse (a town, an unknown browser) is stored.

describe("sourceLabels", () => {
    it("reads a tagged landing as the collector does", () => {
        const collector = resolveSource(
            { $utm_source: "google", $utm_medium: "cpc", $utm_campaign: "spring" },
            sharedDatasets(),
        );
        expect(
            sourceLabels({ utmSource: "google", utmMedium: "cpc", utmCampaign: "spring" }),
        ).toMatchObject({
            channel: collector.channel,
            source: collector.source,
            campaign: "spring",
        });
    });

    it("reads a referral as the collector does", () => {
        // The SDK sends the referring site's hostname (web SDK reference).
        const collector = resolveSource({ $referrer: "news.ycombinator.com" }, sharedDatasets());
        expect(sourceLabels({ referrer: "https://news.ycombinator.com/item?id=1" })).toMatchObject({
            channel: collector.channel,
            source: collector.source,
            referrer: "news.ycombinator.com",
        });
    });

    it("reads a source given by name: known names take their channel, others are referrals", () => {
        const datasets = {
            spam: new Set<string>(),
            sources: new Map([["google.com", { name: "Google", channel: "Organic Search" }]]),
        };
        expect(sourceLabels({ name: "GOOGLE" }, datasets)).toMatchObject({
            source: "Google",
            channel: "Organic Search",
        });
        expect(sourceLabels({ name: "Some Newsletter" }, datasets)).toMatchObject({
            source: "Some Newsletter",
            channel: "Referral",
        });
        // A referrer or a tag wins over the name.
        expect(sourceLabels({ name: "Ignored", referrer: "news.ycombinator.com" }).source).not.toBe(
            "Ignored",
        );
    });

    it("reads nothing as direct", () => {
        expect(sourceLabels({})).toMatchObject({ channel: "Direct", source: "(direct)" });
    });
});

describe("regionLabel", () => {
    it("keeps a listed region, by any of its spellings, and nothing else", () => {
        expect(regionLabel("CA", "Ontario")).toBe("Ontario");
        expect(regionLabel("AT", "State of Vienna")).toBe("Vienna");
        expect(regionLabel("FR", "Le Marin")).toBeNull();
        expect(regionLabel("SI", "Ljubljana")).toBeNull();
    });
});

describe("device, browser and system", () => {
    it("map onto the collector's families", () => {
        expect(deviceLabel("Mobile")).toBe("mobile");
        expect(deviceLabel("tablet")).toBe("tablet");
        expect(deviceLabel("smart tv")).toBeNull();
        expect(browserLabel("Chrome Mobile")).toBe("Chrome");
        expect(browserLabel("Microsoft Edge")).toBe("Edge");
        expect(browserLabel("Mobile Safari")).toBe("Safari");
        expect(browserLabel("Netscape")).toBe("Other");
        expect(osLabel("Mac OS X")).toBe("macOS");
        expect(osLabel("Macintosh")).toBe("macOS");
        expect(osLabel("Chrome OS")).toBe("ChromeOS");
        expect(osLabel("Windows Phone")).toBe("Windows");
        expect(osLabel("BeOS")).toBe("Other");
    });
});

describe("languageLabel", () => {
    it("keeps the primary language when it is one", () => {
        expect(languageLabel("pt-br")).toBe("pt");
        expect(languageLabel("EN")).toBe("en");
        expect(languageLabel("(not set)")).toBeNull();
        expect(languageLabel("xx-yy")).toBeNull();
    });
});

describe("pathLabel", () => {
    it("files a path as the rollup does", () => {
        expect(pathLabel("/pricing")).toBe("/pricing");
        expect(pathLabel("https://example.com/")).toBe("(not set)");
        expect(pathLabel("")).toBe("(not set)");
        expect(pathLabel(`/${"a".repeat(LIMITS.MAX_CAPTURED_PATH_LENGTH + 10)}`)).toHaveLength(
            LIMITS.MAX_CAPTURED_PATH_LENGTH,
        );
    });
});
