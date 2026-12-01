import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { LIMITS } from "@analyticstrend/event-schema";
import { buildApp } from "../app.ts";
import { prisma } from "../db.ts";
import { provisionProject } from "../provision.ts";

const ACCOUNT = "vitest-partial-batch";
let writeKey: string;
let projectId: string;

const apps: ReturnType<typeof buildApp>[] = [];
function buildTestApp() {
    const app = buildApp();
    apps.push(app);
    return app;
}

beforeAll(async () => {
    ({ writeKey, projectId } = await provisionProject(
        ACCOUNT,
        "partial-batch-project",
        "extension",
    ));
});

afterAll(async () => {
    await prisma.userDay.deleteMany({ where: { projectId } });
    await prisma.account.deleteMany({ where: { name: ACCOUNT } });
    await Promise.all(apps.map((app) => app.close()));
    await prisma.$disconnect();
});

function batch(events: unknown[], overrides: Record<string, unknown> = {}) {
    return {
        writeKey,
        client: "extension",
        clientVersion: "0.1.0",
        anonymousId: "77776666-5555-4444-3333-222211110000",
        events,
        ...overrides,
    };
}

function goodEvent(name: string) {
    return { name, ts: new Date().toISOString() };
}

describe("POST /v1/collect with a partially invalid batch", () => {
    // The reproduction from the branch review: ninety-nine good events and one
    // named "Page View" used to persist zero, because validateBatch returned on
    // the first failure, the route answered 400, and both transports classify
    // 400 as permanent — so the client dropped the entire chunk with no signal.
    it("accepts the good events and reports only the bad one", async () => {
        const events: unknown[] = Array.from({ length: LIMITS.MAX_EVENTS_PER_BATCH - 1 }, () =>
            goodEvent("ninety_nine"),
        );
        events.splice(40, 0, { name: "Page View", ts: new Date().toISOString() });

        const response = await buildTestApp().inject({
            method: "POST",
            url: "/v1/collect",
            payload: batch(events),
        });

        expect(response.statusCode).toBe(202);
        const body = response.json();
        expect(body.accepted).toBe(LIMITS.MAX_EVENTS_PER_BATCH - 1);
        expect(body.invalidEvents).toEqual([
            { index: 40, error: "event name must match ^[a-z0-9_]{1,64}$: Page View" },
        ]);

        const stored = await prisma.event.count({ where: { projectId, name: "ninety_nine" } });
        expect(stored).toBe(LIMITS.MAX_EVENTS_PER_BATCH - 1);
    });

    it("reports each kind of per-event failure without losing the rest", async () => {
        const response = await buildTestApp().inject({
            method: "POST",
            url: "/v1/collect",
            payload: batch([
                goodEvent("mixed_batch_ok"),
                { name: "skewed_clock", ts: "2027-06-01T00:00:00.000Z" },
                {
                    name: "bad_props",
                    ts: new Date().toISOString(),
                    props: { blob: "x".repeat(4096) },
                },
                { name: "no_timestamp" },
                "not an object",
            ]),
        });

        expect(response.statusCode).toBe(202);
        const body = response.json();
        expect(body.accepted).toBe(1);
        expect(body.invalidEvents.map((entry: { index: number }) => entry.index)).toEqual([
            1, 2, 3, 4,
        ]);
        expect(await prisma.event.count({ where: { projectId, name: "mixed_batch_ok" } })).toBe(1);
    });

    // The other half of the contract: the envelope is what a 400 is *for*. A
    // batch nobody can attribute or store has no good events to salvage.
    it("still answers 400 for a malformed envelope", async () => {
        const response = await buildTestApp().inject({
            method: "POST",
            url: "/v1/collect",
            payload: batch([goodEvent("unreachable")], { client: "mobile" }),
        });

        expect(response.statusCode).toBe(400);
        expect(response.json().error).toContain("client must be");
        expect(await prisma.event.count({ where: { projectId, name: "unreachable" } })).toBe(0);
    });

    it("answers 202 with nothing accepted when every event is invalid", async () => {
        const response = await buildTestApp().inject({
            method: "POST",
            url: "/v1/collect",
            payload: batch([{ name: "ALL BAD", ts: new Date().toISOString() }]),
        });

        expect(response.statusCode).toBe(202);
        expect(response.json().accepted).toBe(0);
        expect(response.json().invalidEvents).toHaveLength(1);
    });
});

// Reads the real blocklist rather than a fixture, and skips when it has not
// been fetched — the same ruling geo.test.ts makes about the country database.
// A checkout without `pnpm --filter api referrers` is a working checkout.
const SPAM_PATH = join(import.meta.dirname, "..", "..", "data", "referrer-spam.json");
const blocklist: string[] = existsSync(SPAM_PATH)
    ? (JSON.parse(readFileSync(SPAM_PATH, "utf8")) as string[])
    : [];
const withBlocklist = blocklist.length > 0 ? describe : describe.skip;

withBlocklist("POST /v1/collect with referrer spam", () => {
    it("drops a spam event and keeps its batch-mates", async () => {
        const spamHost = blocklist[0]!;
        const anonymousId = "99998888-7777-6666-5555-444433332222";

        const response = await buildTestApp().inject({
            method: "POST",
            url: "/v1/collect",
            payload: batch(
                [
                    { ...goodEvent("page_view"), props: { $referrer: spamHost } },
                    { ...goodEvent("page_view"), props: { $referrer: "www.google.com" } },
                ],
                { anonymousId },
            ),
        });

        expect(response.statusCode).toBe(202);
        expect(response.json().accepted).toBe(1);

        // A rejected event writes no UserDay row either: blocklisted traffic is
        // bots, and counting it as a visitor is where it does the most damage.
        const rows = await prisma.userDay.findMany({ where: { projectId, anonymousId } });
        expect(rows).toHaveLength(1);
        expect(rows[0]?.source).toBe("Google");
    });

    it("answers 202 with nothing accepted when a batch is all spam", async () => {
        const response = await buildTestApp().inject({
            method: "POST",
            url: "/v1/collect",
            payload: batch([{ ...goodEvent("page_view"), props: { $referrer: blocklist[0]! } }], {
                anonymousId: "99998888-7777-6666-5555-444433330000",
            }),
        });

        expect(response.statusCode).toBe(202);
        expect(response.json().accepted).toBe(0);
    });
});

describe("POST /v1/collect with a page_engagement signal", () => {
    it("accepts a page_engagement with $engaged_ms", async () => {
        const response = await buildTestApp().inject({
            method: "POST",
            url: "/v1/collect",
            payload: batch([
                {
                    name: "page_engagement",
                    ts: new Date().toISOString(),
                    props: { $engaged_ms: 2500, $path: "/" },
                },
            ]),
        });
        expect(response.statusCode).toBe(202);
        expect(response.json()).toMatchObject({ accepted: 1, invalidEvents: [] });
    });
});
