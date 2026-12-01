import { readFileSync } from "node:fs";
import path from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import { buildApp } from "./app.ts";

// Guards for the promises in documentation/privacy-promises.md that no other
// test pins. Each failure here is a promise about to be broken, not a test to
// update: read that document before changing either side.

// Field names that would hold an address or a User-Agent, in any spelling a
// schema is likely to use. A hash of an address is still personal data.
const FORBIDDEN =
    /^(ip|ipAddress|ipHash|clientIp|remoteAddress|forwardedFor|userAgent|userAgentString|ua)$/i;

// Anything finer than a region, in any spelling. Promise 1.3 says the address
// resolves a country and a region; a column like these would make it false.
const FINER_THAN_REGION =
    /^(city|town|locality|postal|postalCode|postcode|zip|zipCode|lat|lng|lon|latitude|longitude|coordinates?|position|location)$/i;

function fieldNames(schema: string): string[] {
    const names: string[] = [];
    for (const [, body] of schema.matchAll(/model\s+\w+\s*\{([^}]*)\}/g)) {
        for (const line of body!.split("\n")) {
            const name = line.trim().match(/^([A-Za-z_]\w*)\s+\S/)?.[1];
            if (name) names.push(name);
        }
    }
    return names;
}

describe("the schema", () => {
    it("catches a column that would store an address or a User-Agent", () => {
        // The check itself, on a schema that breaks the promise.
        const broken = "model Event {\n  id String @id\n  ipAddress String\n  userAgent String?\n}";
        expect(fieldNames(broken).filter((name) => FORBIDDEN.test(name))).toEqual([
            "ipAddress",
            "userAgent",
        ]);
    });

    it("has no column that stores an address or a User-Agent", () => {
        const schema = readFileSync(
            path.join(import.meta.dirname, "..", "prisma", "schema.prisma"),
            "utf8",
        );
        const names = fieldNames(schema);
        expect(names).toContain("country");
        expect(names.filter((name) => FORBIDDEN.test(name))).toEqual([]);
    });

    it("catches a column finer than a region", () => {
        const broken = "model UserDay {\n  region String?\n  city String?\n  latitude Float\n}";
        expect(fieldNames(broken).filter((name) => FINER_THAN_REGION.test(name))).toEqual([
            "city",
            "latitude",
        ]);
    });

    it("stores a region and nothing finer", () => {
        const schema = readFileSync(
            path.join(import.meta.dirname, "..", "prisma", "schema.prisma"),
            "utf8",
        );
        const names = fieldNames(schema);
        expect(names).toContain("region");
        expect(names.filter((name) => FINER_THAN_REGION.test(name))).toEqual([]);
    });
});

describe("the collector", () => {
    const app = buildApp({ sendMail: async () => "sent" as const });
    afterAll(async () => {
        await app.close();
    });

    it("never sets a cookie on the people it measures", async () => {
        const response = await app.inject({
            method: "POST",
            url: "/v1/collect",
            headers: { "content-type": "application/json", origin: "https://customer.example" },
            payload: {
                writeKey: "wk_unknown",
                client: "web",
                clientVersion: "0.2.0",
                anonymousId: "a",
                events: [],
            },
        });

        expect(response.headers["set-cookie"]).toBeUndefined();
    });
});
