// Cuts the Locations map's shapes from Natural Earth, which is in the public
// domain:
//
//   pnpm --filter web maps
//
// Run by hand when a map should change; the output is committed, so building
// the app never downloads anything. Writes app/maps/world.json (countries at
// 1:110m, keyed by the two-letter code UserDay stores) and
// app/maps/regions/{CC}.json for each country whose regions are recorded,
// keyed by the stored region name and simplified to about 3% of 1:10m.
//
// A development tool. It downloads the two Natural Earth files once, into
// node_modules/.cache.
import { existsSync } from "node:fs";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { geoArea } from "d3-geo";
import { merge } from "topojson-client";
import { topology } from "topojson-server";
import { presimplify, quantile, simplify } from "topojson-simplify";
import { listedRegion, REGIONS } from "../../api/src/collect/regions.ts";
import { COUNTRIES, storedName } from "./map-names.mjs";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const out = join(root, "app", "maps");
const cache = join(root, "node_modules", ".cache", "maps");
const SOURCE = "https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/";
const QUANTIZATION = 1e5;
// The share of a region file's points kept: enough for the panel's size.
const KEEP = 0.03;

// d3 reads a ring wound the wrong way as the whole sphere but that shape, and
// draws it as a block over the map. Merging and simplifying can leave a
// polygon so (Maryland and the District of Columbia, on 2026-10-01), so any
// polygon covering more than half the globe has its rings reversed.
function rewound(geometry) {
    const fix = (rings) =>
        geoArea({ type: "Polygon", coordinates: rings }) > 2 * Math.PI
            ? rings.map((ring) => [...ring].reverse())
            : rings;
    if (geometry.type === "Polygon") return { ...geometry, coordinates: fix(geometry.coordinates) };
    if (geometry.type === "MultiPolygon")
        return { ...geometry, coordinates: geometry.coordinates.map(fix) };
    return geometry;
}

async function source(name) {
    const target = join(cache, name);
    if (!existsSync(target)) {
        await mkdir(cache, { recursive: true });
        const response = await fetch(`${SOURCE}${name}`);
        if (!response.ok) throw new Error(`Could not fetch ${name}: ${response.status}`);
        await writeFile(target, Buffer.from(await response.arrayBuffer()));
    }
    return JSON.parse(await readFile(target, "utf8"));
}

async function write(path, value) {
    const text = JSON.stringify(value);
    await writeFile(path, text);
    console.log(`Wrote ${path.slice(root.length + 1)} (${(text.length / 1024).toFixed(1)} KB)`);
}

// The world: every country with a two-letter code, Antarctica aside.
// ISO_A2_EH fills in the codes ISO_A2 leaves as -99, France's and Norway's.
const countries = await source("ne_110m_admin_0_countries.geojson");
const world = {
    type: "FeatureCollection",
    features: countries.features
        .filter(
            (feature) =>
                /^[A-Z]{2}$/.test(feature.properties.ISO_A2_EH) &&
                feature.properties.ISO_A2_EH !== "AQ",
        )
        .map((feature) => ({
            type: "Feature",
            properties: { code: feature.properties.ISO_A2_EH, name: feature.properties.NAME },
            geometry: feature.geometry,
        })),
};
await mkdir(join(out, "regions"), { recursive: true });
await write(join(out, "world.json"), topology({ countries: world }, QUANTIZATION));

// Each recorded country's regions, named as UserDay stores them. Features
// matching no stored name are left out, which also drops far-off territories
// that would shrink the country to fit them.
const provinces = await source("ne_10m_admin_1_states_provinces.geojson");
let gaps = 0;
for (const [country, { regions }] of Object.entries(REGIONS)) {
    const { property, former = [] } = COUNTRIES[country];
    const named = provinces.features
        .filter((feature) => feature.properties.iso_a2 === country)
        .map((feature) => ({
            type: "Feature",
            properties: {
                name: storedName(country, feature.properties[property], regions, listedRegion),
            },
            geometry: feature.geometry,
        }))
        .filter((feature) => feature.properties.name);

    const weighted = presimplify(
        topology({ regions: { type: "FeatureCollection", features: named } }, QUANTIZATION),
    );
    // quantile() ranks weights from the largest, so KEEP is the share of points kept.
    const cut = simplify(weighted, quantile(weighted, KEEP));

    // One shape per stored name: counties become nations and provinces here.
    const names = [...new Set(named.map((feature) => feature.properties.name))].sort();
    const merged = names.map((name) => ({
        type: "Feature",
        properties: { name },
        geometry: rewound(
            merge(
                cut,
                cut.objects.regions.geometries.filter(
                    (geometry) => geometry.properties.name === name,
                ),
            ),
        ),
    }));
    await write(
        join(out, "regions", `${country}.json`),
        topology({ regions: { type: "FeatureCollection", features: merged } }, QUANTIZATION),
    );

    for (const region of regions) {
        if (!names.includes(region) && !former.includes(region)) {
            gaps += 1;
            console.warn(`  ${country}: no shape for ${region}`);
        }
    }
}
if (gaps) console.warn(`${gaps} stored region names have no shape.`);
