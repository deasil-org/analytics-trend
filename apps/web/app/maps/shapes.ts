import type { Feature } from "geojson";
import { feature } from "topojson-client";
import type { GeometryCollection, Topology } from "topojson-specification";

// The map's shapes, loaded only when a map is drawn: each file is
// its own fingerprinted chunk, so the world arrives when Locations opens and a
// country's regions only when it is the filter. Nothing loads on the server.

export type Shape = { key: string; name: string; feature: Feature };

type Module = { default: Topology };

// Typed loaders rather than plain imports, so the compiler never reads the
// files' contents as a type.
const WORLD = import.meta.glob<Module>("./world.json");
const REGION_FILES = import.meta.glob<Module>("./regions/*.json");

function shapes<P extends Record<string, string>>(
    topology: Topology,
    object: string,
    key: keyof P,
): Shape[] {
    const collection = feature(topology, topology.objects[object] as GeometryCollection<P>);
    return collection.features.map((shape) => ({
        key: shape.properties[key] as string,
        name: (shape.properties.name ?? shape.properties[key]) as string,
        feature: shape,
    }));
}

/** Every country, keyed by the two-letter code UserDay stores. */
export async function loadWorld(): Promise<Shape[]> {
    const { default: topology } = await WORLD["./world.json"]!();
    return shapes<{ code: string; name: string }>(topology, "countries", "code");
}

/** One country's regions, keyed by the stored name, or null when its regions are not recorded. */
export async function loadRegions(country: string): Promise<Shape[] | null> {
    // Only a two-letter code can name a file, so no input reaches past them.
    if (!/^[A-Z]{2}$/.test(country)) return null;
    const load = REGION_FILES[`./regions/${country}.json`];
    if (!load) return null;
    const { default: topology } = await load();
    return shapes<{ name: string }>(topology, "regions", "name");
}
