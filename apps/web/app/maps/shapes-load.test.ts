import { describe, expect, it } from "vitest";
import { loadRegions, loadWorld } from "./shapes.ts";

describe("loadWorld", () => {
    it("gives each country its stored code and name", async () => {
        const world = await loadWorld();
        expect(world.find((shape) => shape.key === "CA")?.name).toBe("Canada");
        expect(world.every((shape) => shape.feature.type === "Feature")).toBe(true);
    });
});

describe("loadRegions", () => {
    it("gives a recorded country's regions by their stored names", async () => {
        const regions = await loadRegions("CA");
        expect(regions?.map((shape) => shape.key)).toContain("Quebec");
    });

    it("has nothing for a country whose regions are not recorded", async () => {
        expect(await loadRegions("SI")).toBeNull();
    });

    it("never reaches outside the region files", async () => {
        expect(await loadRegions("../world")).toBeNull();
        expect(await loadRegions("ca")).toBeNull();
    });
});
