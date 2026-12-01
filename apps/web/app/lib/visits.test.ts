import { describe, expect, it } from "vitest";
import { allMessages } from "../i18n/messages.server.ts";
import { createTranslator } from "../i18n/react.tsx";
import { durationText, rateText } from "./visits.ts";

const EN = createTranslator("en", allMessages("en"), "dashboard");
const FR = createTranslator("fr", allMessages("fr"), "dashboard");

describe("durationText", () => {
    it("reads as seconds, minutes and seconds, or hours and minutes", () => {
        expect(durationText(48, EN)).toBe("48s");
        expect(durationText(134, EN)).toBe("2m 14s");
        expect(durationText(3780, EN)).toBe("1h 3m");
    });

    it("writes its units as the page's language does, through Intl", () => {
        const spaced = (text: string) => text.replace(/\s/gu, " ");
        expect(spaced(durationText(134, FR))).toBe("2min 14s");
        expect(
            spaced(durationText(134, createTranslator("de", allMessages("de"), "dashboard"))),
        ).toBe("2 Min., 14 Sek.");
    });
});

describe("rateText", () => {
    it("reads a share as a percentage, and nothing as a dash", () => {
        expect(rateText(0.25, "en")).toBe("25.0%");
        expect(rateText(null, "en")).toBe("—");
    });

    it("writes the number as the page's language does", () => {
        expect(rateText(0.25, "fr")).toBe("25,0 %");
    });
});
