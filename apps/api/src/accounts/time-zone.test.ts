import { describe, expect, it } from "vitest";
import { canonicalTimeZone, isTimeZone, timeZoneOr } from "./time-zone.ts";

describe("time zones", () => {
    it("accepts IANA names, their aliases and UTC, and nothing else", () => {
        expect(isTimeZone("America/Toronto")).toBe(true);
        expect(isTimeZone("Asia/Kolkata")).toBe(true);
        expect(isTimeZone("Asia/Calcutta")).toBe(true);
        expect(isTimeZone("UTC")).toBe(true);
        expect(isTimeZone("Mars/Olympus")).toBe(false);
        expect(isTimeZone("")).toBe(false);
        expect(isTimeZone(42)).toBe(false);
    });

    it("stores an alias as a name the General tab's list offers", () => {
        const listed = new Set([...Intl.supportedValuesOf("timeZone"), "UTC"]);
        expect(canonicalTimeZone("Asia/Kolkata")).toBe(canonicalTimeZone("Asia/Calcutta"));
        expect(listed.has(canonicalTimeZone("Asia/Kolkata")!)).toBe(true);
        expect(canonicalTimeZone("america/toronto")).toBe("America/Toronto");
        expect(canonicalTimeZone("Etc/UTC")).toBe("UTC");
    });

    it("falls back for anything it does not accept", () => {
        expect(timeZoneOr("Europe/Lisbon")).toBe("Europe/Lisbon");
        expect(timeZoneOr("nonsense")).toBe("UTC");
        expect(timeZoneOr(undefined)).toBe("UTC");
    });
});
