import { describe, expect, it } from "vitest";
import { REGIONS } from "./regions.ts";

// The table is what keeps promise 1.3 true, so its shape is checked as well as
// its use: a typo in an alias would silently store a name nobody reviewed.
describe("the region table", () => {
    const countries = Object.entries(REGIONS);

    it("is keyed by two-letter country codes", () => {
        for (const [country] of countries) expect(country).toMatch(/^[A-Z]{2}$/);
    });

    it("lists each region once, with no stray spaces", () => {
        for (const [, { regions }] of countries) {
            expect(new Set(regions).size).toBe(regions.length);
            for (const name of regions) expect(name).toBe(name.trim());
        }
    });

    it("points every alias at a listed region of the same country, and never at itself", () => {
        for (const [, { regions, aliases = {} }] of countries) {
            for (const [alias, name] of Object.entries(aliases)) {
                expect(regions).toContain(name);
                expect(regions).not.toContain(alias);
            }
        }
    });
});
