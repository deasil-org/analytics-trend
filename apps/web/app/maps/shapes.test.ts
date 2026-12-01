import { existsSync, readFileSync, statSync } from "node:fs";
import { geoArea } from "d3-geo";
import type { FeatureCollection } from "geojson";
import { feature } from "topojson-client";
import { describe, expect, it } from "vitest";
import { REGIONS } from "../../../api/src/collect/regions.ts";
import { COUNTRIES, fold } from "../../scripts/map-names.mjs";

// The committed shape files, checked against the one list of regions the API
// can store: a name added there without a shape here fails the build, rather
// than quietly never appearing on the map.

type Topology = {
    objects: Record<string, { geometries: { properties?: Record<string, unknown> }[] }>;
};
const file = (path: string) => new URL(path, import.meta.url);
const read = (path: string) => JSON.parse(readFileSync(file(path), "utf8")) as Topology;

describe("the region shapes", () => {
    for (const [country, { regions }] of Object.entries(REGIONS)) {
        it(`gives each region of ${country} the API can store exactly one shape`, () => {
            const path = `./regions/${country}.json`;
            expect(existsSync(file(path)), path).toBe(true);
            const names = read(path).objects.regions!.geometries.map(
                (geometry) => geometry.properties?.name,
            );
            expect(names.every((name) => typeof name === "string" && name.length > 0)).toBe(true);
            expect(new Set(names).size).toBe(names.length);

            const former = new Set(COUNTRIES[country]?.former ?? []);
            for (const region of regions) {
                if (former.has(region)) continue;
                expect(
                    names.filter((name) => name === region),
                    `${country}: ${region}`,
                ).toHaveLength(1);
            }
            for (const name of names)
                expect(regions, `${country}: a shape named ${String(name)}`).toContain(name);
        });
    }

    it("has a table entry for every country it cuts", () => {
        expect(Object.keys(COUNTRIES).sort()).toEqual(Object.keys(REGIONS).sort());
    });

    it("keeps every country's file within its budget", () => {
        for (const country of Object.keys(REGIONS)) {
            expect(statSync(file(`./regions/${country}.json`)).size, country).toBeLessThanOrEqual(
                60_000,
            );
        }
    });
});

describe("the world shapes", () => {
    const world = () =>
        read("./world.json").objects.countries!.geometries.map(
            (geometry) => geometry.properties ?? {},
        );

    it("codes every country with the two letters UserDay stores", () => {
        for (const properties of world()) expect(properties.code).toMatch(/^[A-Z]{2}$/);
    });

    it("includes France and Norway, which Natural Earth's plain code leaves blank, and leaves out Antarctica", () => {
        const codes = world().map((properties) => properties.code);
        for (const code of ["FR", "NO", "CA", "US", "GB"]) expect(codes).toContain(code);
        expect(codes).not.toContain("AQ");
    });

    it("stays within its budget", () => {
        expect(statSync(file("./world.json")).size).toBeLessThanOrEqual(120_000);
    });
});

describe("fold", () => {
    it("matches names whatever their accents and case", () => {
        expect(fold("Córdoba")).toBe(fold("cordoba"));
        expect(fold("Ōita")).toBe(fold("Oita"));
        expect(fold("Dún Laoghaire–Rathdown")).toBe(fold("Dun Laoghaire Rathdown"));
    });
});

// A ring wound the wrong way reads, to d3, as the whole sphere but that shape:
// it draws as a block over the map. So no polygon may cover half the globe.
describe("the shapes' winding", () => {
    const polygons = (path: string, object: string) => {
        const topology = JSON.parse(readFileSync(file(path), "utf8"));
        const collection = feature(
            topology,
            topology.objects[object],
        ) as unknown as FeatureCollection;
        return collection.features.flatMap((shape) => {
            const geometry = shape.geometry;
            const parts =
                geometry.type === "Polygon"
                    ? [geometry.coordinates]
                    : geometry.type === "MultiPolygon"
                      ? geometry.coordinates
                      : [];
            return parts.map((coordinates) => ({
                name: String(shape.properties?.name ?? shape.properties?.code),
                coordinates,
            }));
        });
    };

    it("winds every world and region polygon as d3 reads it", () => {
        const files = [
            ["./world.json", "countries"],
            ...Object.keys(REGIONS).map((country) => [`./regions/${country}.json`, "regions"]),
        ];
        const reversed = files.flatMap(([path, object]) =>
            polygons(path!, object!)
                .filter(
                    ({ coordinates }) => geoArea({ type: "Polygon", coordinates }) > 2 * Math.PI,
                )
                .map(({ name }) => `${path}: ${name}`),
        );
        expect(reversed).toEqual([]);
    });
});
