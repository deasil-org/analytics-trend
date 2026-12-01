import { readFileSync } from "node:fs";
import { join } from "node:path";
import { Reader, type CityResponse } from "maxmind";
import { listedRegion } from "./regions.ts";

// The DB-IP IP-to-City Lite database, read from disk at startup. Fetch it with
// `pnpm --filter api geoip` (scripts/fetch-geoip.mjs); the Docker build does
// that for itself. It is the city database because that is DB-IP's only free
// file with regions; the city and position it also holds are never read.
//
// A local file rather than a lookup service, for the reason the whole product
// exists: a per-request call to a third party would hand every visitor's IP
// address to that third party, which is precisely the thing customers are told
// does not happen here. It also keeps self-hosting honest — no outbound calls —
// and costs nothing per request.
const DEFAULT_DB_PATH =
    process.env.GEOIP_DB_PATH ??
    join(import.meta.dirname, "..", "..", "data", "dbip-city-lite.mmdb");

// What an address resolves to: a country code, and a state, province or
// territory by name. Never the address, and never anything finer.
export type Location = { country?: string; region?: string };

export type LocationLookup = (ip: string | undefined) => Location | undefined;

function named(value: string | undefined): string | undefined {
    const trimmed = value?.trim();
    return trimmed ? trimmed : undefined;
}

/**
 * Maps one database record to what the collector keeps. Pure, so it is tested
 * without the 121 MB file. It reads the country and the region only: the
 * record also names a city and gives a position, and neither is collected
 * (privacy promise 1.3). The region is kept only when regions.ts lists it,
 * because the database's region is a town in some countries. A record from
 * the old country database maps to a country alone.
 */
export function toLocation(record: CityResponse | null | undefined): Location | undefined {
    const country = named(record?.country?.iso_code);
    if (!country) return undefined;

    const given = named(record?.subdivisions?.[0]?.names?.en);
    const region = given ? listedRegion(country, given) : undefined;
    return region ? { country, region } : { country };
}

/**
 * Reads a location database and returns a lookup for it.
 *
 * Returns a lookup that always answers undefined when the database is missing
 * or unreadable. A collector that refused events because a geolocation file was
 * absent would be trading the whole product for two optional columns, and
 * self-hosters who never fetch the database should simply get no location.
 */
export function createLocationLookup(path: string = DEFAULT_DB_PATH): LocationLookup {
    let reader: Reader<CityResponse>;

    try {
        // Read once, synchronously, at startup: 121 MB, held as a Buffer outside
        // the V8 heap. A synchronous lookup afterwards keeps the collector's hot
        // path free of an await it would otherwise pay per request.
        reader = new Reader<CityResponse>(readFileSync(path));
    } catch (error) {
        console.warn(
            `[geoip] No location database at ${path}, so events will be stored without a location. ` +
                `Fetch it with: pnpm --filter api geoip (${(error as Error).message})`,
        );
        return () => undefined;
    }

    return (ip) => {
        if (!ip) return undefined;

        try {
            // Private and loopback addresses are simply absent from the database, so
            // local traffic resolves to nothing rather than to a wrong place.
            return toLocation(reader.get(ip));
        } catch {
            // `get` throws on anything that is not a valid address — a spoofed
            // header, an IPv6 zone suffix. An unusable address is the same outcome as
            // an unknown one.
            return undefined;
        }
    };
}

let shared: LocationLookup | undefined;

/**
 * The process-wide lookup. Built on first use so that importing this module —
 * which the tests do — never reads 121 MB from disk on its own.
 */
export function lookupLocation(ip: string | undefined): Location | undefined {
    shared ??= createLocationLookup();
    return shared(ip);
}
