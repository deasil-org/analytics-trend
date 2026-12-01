import { existsSync } from "node:fs";
import { join } from "node:path";
import type { CityResponse } from "maxmind";
import { describe, expect, it } from "vitest";
import { createLocationLookup, toLocation } from "./geo.ts";

const DB_PATH = join(import.meta.dirname, "..", "..", "data", "dbip-city-lite.mmdb");

// Records shaped like the database's, written out so these tests need no file.
// Cast because the reader's types mark fields this mapper never reads as required.
function record(value: object): CityResponse {
    return value as CityResponse;
}

const MONTREAL = record({
    country: { iso_code: "CA" },
    subdivisions: [{ names: { en: "Quebec" } }],
    city: { names: { en: "Montréal" } },
    location: { latitude: 45.50884, longitude: -73.58781 },
});

function region(country: string, name: string): CityResponse {
    return record({ country: { iso_code: country }, subdivisions: [{ names: { en: name } }] });
}

describe("toLocation", () => {
    it("maps a country code and a region name", () => {
        expect(toLocation(MONTREAL)).toEqual({ country: "CA", region: "Quebec" });
    });

    it("never reads the city or the position, though the record has both", () => {
        // Nothing finer than a region is collected: privacy promise 1.3.
        const location = toLocation(MONTREAL) ?? {};
        expect(Object.keys(location).sort()).toEqual(["country", "region"]);
        expect(JSON.stringify(location)).not.toContain("Montréal");
    });

    it("drops an empty region rather than storing it", () => {
        expect(
            toLocation(
                record({ country: { iso_code: "CA" }, subdivisions: [{ names: { en: " " } }] }),
            ),
        ).toEqual({
            country: "CA",
        });
    });

    it("reads a record from the old country database as a country only", () => {
        // A self-hoster who has not refetched keeps their countries.
        expect(toLocation(record({ country: { iso_code: "GB" } }))).toEqual({ country: "GB" });
    });

    it("gives nothing for a record with no country", () => {
        expect(
            toLocation(record({ subdivisions: [{ names: { en: "Nowhere" } }] })),
        ).toBeUndefined();
        expect(toLocation(null)).toBeUndefined();
    });
});

describe("toLocation, only listed regions", () => {
    it("keeps a listed state, province or territory", () => {
        expect(toLocation(region("US", "California"))).toEqual({
            country: "US",
            region: "California",
        });
        expect(toLocation(region("CA", "Yukon"))).toEqual({ country: "CA", region: "Yukon" });
    });

    it("stores one name for each of the database's spellings of a region", () => {
        expect(toLocation(region("AU", "ACT"))?.region).toBe("Australian Capital Territory");
        expect(toLocation(region("DE", "Free and Hanseatic City of Hamburg"))?.region).toBe(
            "Hamburg",
        );
        expect(toLocation(region("IE", "Connaught"))?.region).toBe("Connacht");
    });

    it("keeps only the country when a listed country's record names a town", () => {
        // DB-IP files some overseas towns under France's code.
        expect(toLocation(region("FR", "Le Marin"))).toEqual({ country: "FR" });
    });

    it("keeps only the country where the country's divisions are not listed", () => {
        // Slovenia's are municipalities, Malta's local councils, and Latvia's
        // include Riga: a town or city, which promise 1.3 rules out.
        expect(toLocation(region("SI", "Municipality of Domžale"))).toEqual({ country: "SI" });
        expect(toLocation(region("MT", "Valletta"))).toEqual({ country: "MT" });
        expect(toLocation(region("LV", "Riga"))).toEqual({ country: "LV" });
    });
});

// Skipped rather than failed when the database has not been fetched. It is a
// 121 MB monthly binary that is deliberately not in the repository, and a
// checkout without it is a working checkout — the collector runs, events just
// carry no location. `pnpm --filter api geoip` fetches it.
const withDatabase = existsSync(DB_PATH) ? describe : describe.skip;

withDatabase("createLocationLookup, against the real database", () => {
    const lookup = createLocationLookup(DB_PATH);

    it("resolves a well-known public address to its country, and nothing finer than a region", () => {
        const location = lookup("8.8.8.8");
        expect(location?.country).toBe("US");
        // A state, whichever one this month's data says; a missing region would
        // mean the database stopped giving them, and the column would silently
        // stay empty.
        expect(location?.region).toMatch(/\S/);
        expect(
            Object.keys(location ?? {}).every((key) => key === "country" || key === "region"),
        ).toBe(true);
    });

    it("keeps only the country where the database names a municipality", () => {
        // Slovenia's academic network, which DB-IP places in "Ljubljana", and a
        // Latvian address it places in "Riga".
        expect(lookup("193.2.1.66")).toEqual({ country: "SI" });
        expect(lookup("85.254.0.1")).toEqual({ country: "LV" });
    });

    it("resolves IPv6 as well as IPv4", () => {
        // Asserted as a shape rather than a place: this is an anycast address, and
        // pinning a country here would be pinning one month of one vendor's data.
        expect(lookup("2606:4700:4700::1111")?.country).toMatch(/^[A-Z]{2}$/);
    });

    it("gives nothing for loopback and private addresses", () => {
        expect(lookup("127.0.0.1")).toBeUndefined();
        expect(lookup("10.0.0.5")).toBeUndefined();
        expect(lookup("::1")).toBeUndefined();
    });

    it("gives nothing for something that is not an address", () => {
        expect(lookup("not-an-ip")).toBeUndefined();
        expect(lookup("")).toBeUndefined();
        expect(lookup(undefined)).toBeUndefined();
    });
});

describe("createLocationLookup, with no database", () => {
    it("answers undefined rather than refusing to start", () => {
        const lookup = createLocationLookup(join(import.meta.dirname, "no-such-file.mmdb"));
        expect(lookup("8.8.8.8")).toBeUndefined();
    });
});
