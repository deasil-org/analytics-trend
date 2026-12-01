import { existsSync } from "node:fs";
import { join } from "node:path";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { buildApp } from "../app.ts";
import { prisma } from "../db.ts";
import { provisionProject } from "../provision.ts";
import { createLocationLookup } from "./geo.ts";

const ACCOUNT = "vitest-country";
const ANON = "cccccccc-bbbb-cccc-dddd-eeeeeeeeeeee";
const DB_PATH = join(import.meta.dirname, "..", "..", "data", "dbip-city-lite.mmdb");

let projectId: string;
let writeKey: string;

const apps: ReturnType<typeof buildApp>[] = [];

// Built after TRUST_PROXY_HOPS is set, because Fastify reads it at construction.
function buildTestApp(hops: string) {
    process.env.TRUST_PROXY_HOPS = hops;
    const app = buildApp({ sendMail: async () => "sent" as const });
    apps.push(app);
    return app;
}

beforeAll(async () => {
    ({ projectId, writeKey } = await provisionProject(ACCOUNT, "country-project", "web"));
});

beforeEach(async () => {
    await prisma.event.deleteMany({ where: { projectId } });
    await prisma.userDay.deleteMany({ where: { projectId } });
});

afterAll(async () => {
    delete process.env.TRUST_PROXY_HOPS;
    await prisma.userDay.deleteMany({ where: { projectId } });
    await prisma.account.deleteMany({ where: { name: ACCOUNT } });
    await Promise.all(apps.map((app) => app.close()));
    await prisma.$disconnect();
});

function collect(
    app: ReturnType<typeof buildApp>,
    forwardedFor?: string,
    envelope: Record<string, unknown> = {},
) {
    return app.inject({
        method: "POST",
        url: "/v1/collect",
        headers: {
            "content-type": "application/json",
            ...(forwardedFor ? { "x-forwarded-for": forwardedFor } : {}),
        },
        payload: {
            writeKey,
            client: "web",
            clientVersion: "0.1.0",
            anonymousId: ANON,
            events: [{ name: "page_view", ts: new Date().toISOString() }],
            ...envelope,
        },
    });
}

function uninstall(app: ReturnType<typeof buildApp>, forwardedFor: string, extra = "") {
    return app.inject({
        method: "GET",
        url: `/v1/uninstall?k=${writeKey}&u=${ANON}${extra}`,
        headers: { "x-forwarded-for": forwardedFor },
    });
}

async function storedCountry(): Promise<string | null> {
    const event = await prisma.event.findFirstOrThrow({ where: { projectId } });
    return event.country;
}

const withDatabase = existsSync(DB_PATH) ? describe : describe.skip;

withDatabase("country on collected events", () => {
    it("resolves the country from the address the proxy observed", async () => {
        const response = await collect(buildTestApp("1"), "8.8.8.8");

        expect(response.statusCode).toBe(202);
        expect(await storedCountry()).toBe("US");
    });

    it("records the country and region on the visitor's day, and never the address", async () => {
        await collect(buildTestApp("1"), "8.8.8.8");

        const day = await prisma.userDay.findFirstOrThrow({ where: { projectId } });
        expect(day.country).toBe("US");
        // The region the database gives this address, carried all the way from
        // the route to the row.
        expect(day.region).toMatch(/\S/);
        expect(day.region).toBe(createLocationLookup(DB_PATH)("8.8.8.8")?.region);
        expect(JSON.stringify(day)).not.toContain("8.8.8.8");
    });

    it("never stores the address itself, only the country", async () => {
        // The promise made on every page of the site: the IP resolves a country and
        // is then discarded. This is the assertion that keeps it true.
        await collect(buildTestApp("1"), "8.8.8.8");

        const event = await prisma.event.findFirstOrThrow({ where: { projectId } });
        // Every column of the stored row, not just the ones this test expected to
        // be filled. The id is a BigInt, which JSON.stringify refuses on its own.
        const serialized = JSON.stringify(event, (_key, value) =>
            typeof value === "bigint" ? value.toString() : value,
        );

        expect(serialized).not.toContain("8.8.8.8");
        expect(event.country).toBe("US");
    });

    it("ignores a forwarded address when no proxy is trusted", async () => {
        // With nothing in front of the collector, X-Forwarded-For is just a header
        // the sender wrote. Honouring it would let anyone choose which country
        // their events are counted in.
        const response = await collect(buildTestApp("0"), "8.8.8.8");

        expect(response.statusCode).toBe(202);
        expect(await storedCountry()).toBeNull();
    });

    it("accepts events with no resolvable country", async () => {
        // Local traffic, a private network, an address the database does not know.
        // The event is worth keeping either way; the column is simply empty.
        const response = await collect(buildTestApp("1"), "10.0.0.5");

        expect(response.statusCode).toBe(202);
        expect(await storedCountry()).toBeNull();
    });
});

withDatabase("a declined location", () => {
    // Firefox's locationInfo permission, declined: the extension SDK sends
    // location: false, and the address must then resolve to nothing at all.
    it("works out no country or region when the batch says location: false", async () => {
        const response = await collect(buildTestApp("1"), "8.8.8.8", { location: false });

        expect(response.statusCode).toBe(202);
        expect(await storedCountry()).toBeNull();
        expect(await prisma.userDay.findFirstOrThrow({ where: { projectId } })).toMatchObject({
            country: null,
            region: null,
        });
    });

    it("still works one out for any other location value", async () => {
        await collect(buildTestApp("1"), "8.8.8.8", { location: true });

        expect(await storedCountry()).toBe("US");
    });

    it("works out no country for an uninstall whose link says l=0", async () => {
        await uninstall(buildTestApp("1"), "8.8.8.8", "&l=0");

        expect(await storedCountry()).toBeNull();
    });

    it("still works one out for an uninstall link without it", async () => {
        await uninstall(buildTestApp("1"), "8.8.8.8");

        expect(await storedCountry()).toBe("US");
    });
});
