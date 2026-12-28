import type { Prisma } from "@prisma/client";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { hashPassword } from "../accounts/auth.ts";
import { buildApp } from "../app.ts";
import { prisma } from "../db.ts";
import { createToken } from "../tokens/tokens.ts";
import { DescribeTimedOut, describeProject } from "./describe.ts";
import { listEveryProject } from "../test-utils/member-projects.ts";

// describe_project: a property value is named only when 5
// distinct visitors sent it, whatever its shape, and nothing it answers holds
// a visitor's id.

const DOMAIN = "@mcp-describe.test";
const ACCOUNT = "vitest-mcp-describe";
const DAY = 86_400_000;
const app = buildApp({ fillGoal: async () => {} });
const LONG_KEY = `${"K".repeat(200)}tail`;
const visitor = (i: number) => `anon-mcp-describe-${i}-zq7`;

let webId: string;
let appId: string;
let extensionId: string;
let otherId: string;
let secret: string;

async function clean() {
    await prisma.user.deleteMany({ where: { email: { endsWith: DOMAIN } } });
    await prisma.account.deleteMany({ where: { name: { startsWith: ACCOUNT } } });
}

async function described(id: string) {
    const project = await prisma.project.findUniqueOrThrow({ where: { id } });
    return describeProject(project, new Date());
}

const property = async (event: string, key: string) => {
    const found = (await described(webId)).events
        .find((each) => each.name === event)
        ?.properties.find((each) => each.key === key);
    if (!found) throw new Error(`no ${event}.${key}`);
    return found;
};

beforeAll(async () => {
    await clean();
    const account = await prisma.account.create({ data: { name: ACCOUNT } });
    const second = await prisma.account.create({ data: { name: `${ACCOUNT}-second` } });
    const created = new Date(Date.now() - 30 * DAY);
    const web = await prisma.project.create({
        data: {
            name: "Site",
            kind: "web",
            writeKey: "wk_mcp_describe_web",
            accountId: account.id,
            createdAt: created,
        },
    });
    const appProject = await prisma.project.create({
        data: {
            name: "App",
            kind: "app",
            writeKey: "wk_mcp_describe_app",
            accountId: account.id,
            createdAt: created,
        },
    });
    const extension = await prisma.project.create({
        data: {
            name: "Extension",
            kind: "extension",
            writeKey: "wk_mcp_describe_ext",
            accountId: account.id,
            createdAt: created,
        },
    });
    const other = await prisma.project.create({
        data: {
            name: "Other",
            kind: "web",
            writeKey: "wk_mcp_describe_other",
            accountId: second.id,
            createdAt: created,
        },
    });
    webId = web.id;
    appId = appProject.id;
    extensionId = extension.id;
    otherId = other.id;
    const user = await prisma.user.create({
        data: {
            email: `writer${DOMAIN}`,
            passwordHash: await hashPassword("a-long-enough-password"),
            memberships: {
                create: [
                    { accountId: account.id, role: "read", tokensAllowed: true },
                    { accountId: second.id, role: "admin" },
                ],
            },
        },
    });
    await listEveryProject(account.id);
    const made = await createToken({
        userId: user.id,
        accountId: account.id,
        name: "t",
        kind: "read",
        expiry: "1w",
        now: new Date(),
    });
    if (!made.ok) throw new Error(made.error);
    secret = made.secret;

    const ts = new Date(Date.now() - 2 * DAY);
    const send = (name: string, ids: number[], props: Record<string, unknown>) =>
        ids.map((i) => ({
            projectId: webId,
            name,
            anonymousId: visitor(i),
            ts,
            props: props as object,
            client: "web",
            clientVersion: "0.5.0",
        }));
    const range = (from: number, count: number) =>
        Array.from({ length: count }, (_, i) => from + i);
    const long = (tail: string) => "L".repeat(200) + tail.repeat(50);
    await prisma.event.createMany({
        data: [
            ...send("signup", range(0, 5), { plan: "pro" }),
            ...send("signup", range(10, 4), { plan: "team" }),
            ...send("signup", range(20, 1), { plan: "x@y.test" }),
            // One visitor sending a value many times is still one visitor.
            ...Array.from({ length: 6 }, () => send("signup", [30], { plan: "solo" })).flat(),
            // A key one visitor sent, such as an email used as a key.
            ...send("keys", range(0, 5), { ok: "1" }),
            ...send("keys", [0], { "me@x.test": "a" }),
            ...send("page_view", range(0, 5), { $path: "/pricing", $secret: "reserved-value" }),
            ...send("long", range(0, 5), { text: long("a") }),
            ...send("long", range(5, 5), { text: long("b") }),
            ...send("shapes", range(0, 5), {
                amount: 42,
                flag: true,
                tags: ["a", "b"],
                nested: { k: 1 },
            }),
            // 22 values, each sent by 5 visitors; "v00" most often (an extra event each).
            ...Array.from({ length: 22 }, (_, v) =>
                send("many", range(0, 5), { choice: `v${String(v).padStart(2, "0")}` }),
            ).flat(),
            ...send("many", range(0, 5), { choice: "v00" }),
            // A JSON null is a value like any other, under the same floor.
            ...send("nulls", range(0, 5), { all: null }),
            ...send("nulls", range(0, 5), { some: null }),
            ...send("nulls", range(10, 3), { some: "x" }),
            ...send("nulls", range(0, 5), { few: "ok" }),
            ...send("nulls", range(10, 2), { few: null }),
            // A key longer than 200 characters is cut like a value.
            ...send("longkey", range(0, 5), { [LONG_KEY]: "1" }),
            // Whatever shape props has, it is not an error.
            {
                projectId: webId,
                name: "bare",
                anonymousId: visitor(0),
                ts,
                props: ["not", "an", "object"],
                client: "web",
                clientVersion: "0.5.0",
            },
        ],
    });
    const goal = await prisma.goal.create({
        data: { projectId: webId, name: "Signed up", kind: "event", eventName: "signup" },
    });
    await prisma.funnel.create({
        data: { projectId: webId, name: "Signup", goalIds: [goal.id], window: "1d" },
    });
    await prisma.dailyEventCount.create({
        data: {
            projectId: webId,
            day: new Date(ts.toISOString().slice(0, 10)),
            name: "signup",
            count: 10,
        },
    });
});

afterAll(async () => {
    await clean();
    await app.close();
    await prisma.$disconnect();
});

async function tool(projectId: string) {
    const response = await app.inject({
        method: "POST",
        url: "/mcp",
        headers: {
            authorization: `Bearer ${secret}`,
            "content-type": "application/json",
            accept: "application/json, text/event-stream",
        },
        payload: {
            jsonrpc: "2.0",
            id: 1,
            method: "tools/call",
            params: { name: "describe_project", arguments: { projectId } },
        },
    });
    expect(response.statusCode).toBe(200);
    return response.json().result as {
        isError?: boolean;
        structuredContent?: unknown;
        content: { text: string }[];
    };
}

describe("describe_project", () => {
    it("names a value 5 visitors sent, and neither one sent by 4 nor one sent by 1", async () => {
        const plan = await property("signup", "plan");
        expect(plan.values).toEqual([{ value: "pro", count: 5 }]);
        expect(plan.moreValues).toBe(3);
        const json = JSON.stringify(await described(webId));
        expect(json).not.toContain("team");
        expect(json).not.toContain("x@y.test");
    });

    it("counts a visitor floor, not an event floor: a value one visitor sent 6 times is not named", async () => {
        expect(JSON.stringify(await described(webId))).not.toContain("solo");
    });

    it("leaves a key's count out while any of its values is withheld, so no withheld count can be derived", async () => {
        const plan = await property("signup", "plan");
        expect(plan).not.toHaveProperty("count");
        expect(Object.keys(plan).sort()).toEqual(["key", "moreValues", "values"]);
        // Every value named: the count stays.
        expect((await property("shapes", "amount")).count).toBe(5);
    });

    it("names a key only when 5 visitors sent it, and counts the rest", async () => {
        const keys = (await described(webId)).events.find((each) => each.name === "keys")!;
        expect(keys.properties.map((each) => each.key)).toEqual(["ok"]);
        expect(keys.moreKeys).toBe(1);
        expect(JSON.stringify(await described(webId))).not.toContain("me@x.test");
        const view = (await described(webId)).events.find((each) => each.name === "page_view")!;
        expect(view.moreKeys).toBeUndefined();
    });

    it("lists reserved properties by key only", async () => {
        const view = (await described(webId)).events.find((each) => each.name === "page_view")!;
        expect(view.properties.map((each) => each.key).sort()).toEqual(["$path", "$secret"]);
        for (const each of view.properties) expect(each).toEqual({ key: each.key, count: 5 });
        expect(JSON.stringify(view)).not.toContain("reserved-value");
        expect(JSON.stringify(view)).not.toContain("/pricing");
    });

    it("groups on the full value, then cuts it to 200 characters", async () => {
        const text = await property("long", "text");
        expect(text.values).toHaveLength(2);
        for (const each of text.values!) {
            expect(each.value).toBe("L".repeat(200));
            expect(each.count).toBe(5);
        }
        expect(text.moreValues).toBeUndefined();
    });

    it("names numbers, booleans, arrays and objects by their text", async () => {
        const found = (await described(webId)).events.find((each) => each.name === "shapes")!;
        const values = Object.fromEntries(
            found.properties.map((each) => [each.key, each.values?.[0]?.value]),
        );
        expect(values).toEqual({
            amount: "42",
            flag: "true",
            tags: '["a", "b"]',
            nested: '{"k": 1}',
        });
    });

    it("keeps the 20 most common values of a key", async () => {
        const choice = await property("many", "choice");
        expect(choice.values).toHaveLength(20);
        expect(choice.values![0]).toEqual({ value: "v00", count: 10 });
        expect(choice.moreValues).toBe(2);
    });

    it("counts a JSON null as a value under the same floor, in the key's count and in its values alike", async () => {
        const all = await property("nulls", "all");
        expect(all).toEqual({ key: "all", count: 5, values: [{ value: "null", count: 5 }] });
        // 5 visitors sent null, 3 sent "x": null is named, "x" is withheld, and the count is left out.
        const some = await property("nulls", "some");
        expect(some).toEqual({ key: "some", values: [{ value: "null", count: 5 }], moreValues: 1 });
    });

    it("never names or counts a null that fewer than 5 visitors sent", async () => {
        const few = await property("nulls", "few");
        expect(few).toEqual({ key: "few", values: [{ value: "ok", count: 5 }], moreValues: 1 });
        expect(few.values!.map((each) => each.value)).not.toContain("null");
    });

    it("cuts a key to 200 characters", async () => {
        const found = (await described(webId)).events.find((each) => each.name === "longkey")!;
        expect(found.properties.map((each) => each.key)).toEqual(["K".repeat(200)]);
    });

    it("gives up with a refusal rather than hold a connection past its timeout", async () => {
        // Each query sleeps past the timeout: on this little data a real one can finish within 1 ms.
        const transaction = prisma.$transaction.bind(prisma) as (
            run: (tx: Prisma.TransactionClient) => Promise<unknown>,
            options?: object,
        ) => Promise<unknown>;
        const spy = vi.spyOn(prisma, "$transaction").mockImplementation(((
            run: (tx: Prisma.TransactionClient) => Promise<unknown>,
            options?: object,
        ) =>
            transaction(
                (tx) =>
                    run({
                        $executeRaw: tx.$executeRaw.bind(tx),
                        $queryRaw: () => tx.$queryRaw`SELECT 1 FROM pg_sleep(3)`,
                    } as unknown as Prisma.TransactionClient),
                options,
            )) as never);
        try {
            await expect(
                describeProject(
                    await prisma.project.findUniqueOrThrow({ where: { id: webId } }),
                    new Date(),
                    1,
                ),
            ).rejects.toBeInstanceOf(DescribeTimedOut);
        } finally {
            spy.mockRestore();
        }
        // The connection is free again: the next answer comes.
        expect((await described(webId)).project.name).toBe("Site");
    });

    it("answers a transaction that could not start (a busy pool, Prisma P2028) like a timeout", async () => {
        const spy = vi
            .spyOn(prisma, "$transaction")
            .mockRejectedValue(
                Object.assign(
                    new Error(
                        "Transaction API error: Unable to start a transaction in the given time.",
                    ),
                    { code: "P2028" },
                ),
            );
        try {
            await expect(
                describeProject(
                    await prisma.project.findUniqueOrThrow({ where: { id: webId } }),
                    new Date(),
                ),
            ).rejects.toBeInstanceOf(DescribeTimedOut);
        } finally {
            spy.mockRestore();
        }
    });

    it("holds no stored anonymous id", async () => {
        const description = await described(webId);
        expect(JSON.stringify(description)).not.toContain("anon-mcp-describe");
        const result = await tool(webId);
        expect(result.content[0]!.text).not.toContain("anon-mcp-describe");
        expect(result.structuredContent).toMatchObject({
            link: `https://analyticstrend.com/projects/${webId}/events`,
            project: { name: "Site", kind: "web" },
        });
    });

    it("describes the project, its goals and its funnels", async () => {
        const description = await described(webId);
        const today = new Date().toISOString().slice(0, 10);
        expect(description.project.firstDay).toBe(
            new Date(Date.now() - 2 * DAY).toISOString().slice(0, 10),
        );
        expect(description.project.eventsHeldFrom).toBe(
            new Date(Date.now() - 2 * DAY).toISOString().slice(0, 10),
        );
        expect(description.project.eventsHeldFrom <= today).toBe(true);
        expect(description.goals).toEqual([
            expect.objectContaining({ name: "Signed up", kind: "event", rule: "event signup" }),
        ]);
        expect(description.funnels).toEqual([
            expect.objectContaining({ name: "Signup", steps: ["Signed up"], window: "1d" }),
        ]);
    });

    it("offers website breakdowns for a website and screens for an app", async () => {
        const web = (await described(webId)).breakdown;
        expect(web.by).toContain("entry_pages");
        expect(web.by).not.toContain("screens");
        expect(web.by).not.toContain("version");
        expect(web.filters).toContain("channel");
        const mobile = (await described(appId)).breakdown;
        expect(mobile.by).toContain("first_screens");
        expect(mobile.by).toContain("version");
        expect(mobile.by).not.toContain("pages");
        expect(mobile.filters).not.toContain("referrer");
        expect(mobile.filters).toContain("version");
    });

    it("offers an extension what its dashboard offers: no sources, no pages or screens, versions always", async () => {
        const { by, filters } = (await described(extensionId)).breakdown;
        expect(by).toEqual(["country", "region", "browser", "os", "device", "language", "version"]);
        expect(filters).toEqual([
            "country",
            "region",
            "browser",
            "os",
            "device",
            "language",
            "version",
        ]);
    });

    it("offers each kind the filters its dashboard menus offer", async () => {
        // Web: every dimension the Sources, Referrals and Pages tables and the overview filter by.
        expect((await described(webId)).breakdown.filters).toEqual([
            "country",
            "region",
            "browser",
            "os",
            "device",
            "language",
            "channel",
            "source",
            "campaign",
            "medium",
            "content",
            "term",
            "entry",
            "referrer",
        ]);
        // An app: its first screens filter on entry, and it has no sources.
        expect((await described(appId)).breakdown.filters).toEqual([
            "country",
            "region",
            "browser",
            "os",
            "device",
            "language",
            "version",
            "entry",
        ]);
    });

    it("refuses a project of another account", async () => {
        expect(await tool(otherId)).toMatchObject({
            isError: true,
            content: [{ text: "No such project" }],
        });
    });
});
