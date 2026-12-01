import { describe, expect, it } from "vitest";
import { demoOn, editionOf, isHosted } from "./edition.ts";

describe("editionOf", () => {
    it("is hosted only when EDITION says hosted", () => {
        expect(editionOf({ EDITION: "hosted" })).toBe("hosted");
        expect(editionOf({ EDITION: " Hosted " })).toBe("hosted");
        expect(isHosted({ EDITION: "HOSTED" })).toBe(true);
    });

    it("is self-hosted for anything else, unset included", () => {
        for (const value of [undefined, "", "self-hosted", "yes", "host"]) {
            expect(editionOf(value === undefined ? {} : { EDITION: value })).toBe("self-hosted");
        }
        expect(isHosted({})).toBe(false);
    });
});

describe("demoOn", () => {
    it("is on only when DEMO says on", () => {
        expect(demoOn({ DEMO: "on" })).toBe(true);
        expect(demoOn({ DEMO: " ON " })).toBe(true);
        for (const value of [undefined, "", "off", "true", "1"]) {
            expect(demoOn(value === undefined ? {} : { DEMO: value })).toBe(false);
        }
    });
});
