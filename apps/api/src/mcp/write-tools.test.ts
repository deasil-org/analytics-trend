import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import { buildApp } from "../app.ts";
import { prisma } from "../db.ts";
import { createToken } from "../tokens/tokens.ts";
import { READ_TOOLS, WRITE_TOOLS } from "./tool-names.ts";
import { listEveryProject } from "../test-utils/member-projects.ts";

// The write tools: a manage token, whose owner is Write or
// Admin at the time of the call, creates projects and creates and changes
// goals and funnels exactly as the dashboard does. Nothing is deleted.

const DOMAIN = "@mcp-write.test";
const ACCOUNT = "vitest-mcp-write";
const fill = vi.fn(async () => {});
const app = buildApp({ fillGoal: fill });

async function clean() {
    await prisma.user.deleteMany({ where: { email: { endsWith: DOMAIN } } });
    await prisma.account.deleteMany({ where: { name: { startsWith: ACCOUNT } } });
}

beforeEach(async () => {
    await clean();
    fill.mockClear();
});
afterAll(async () => {
    await clean();
    await app.close();
    await prisma.$disconnect();
});

async function setUp() {
    const account = await prisma.account.create({ data: { name: ACCOUNT } });
    const project = await prisma.project.create({
        data: {
            name: "Site",
            kind: "web",
            writeKey: `wk_mcp_write_${account.id}`,
            accountId: account.id,
        },
    });
    const user = await prisma.user.create({
        data: {
            email: `writer${DOMAIN}`,
            passwordHash: "x",
            memberships: { create: { accountId: account.id, role: "write", tokensAllowed: true } },
        },
    });
    await listEveryProject(account.id);
    const token = async (kind: "read" | "manage") => {
        const made = await createToken({
            userId: user.id,
            accountId: account.id,
            name: kind,
            kind,
            expiry: "1w",
            now: new Date(),
        });
        if (!made.ok) throw new Error(made.error);
        return made.secret;
    };
    let id = 0;
    const call = async (secret: string, method: string, params: object) => {
        const response = await app.inject({
            method: "POST",
            url: "/mcp",
            headers: {
                authorization: `Bearer ${secret}`,
                "content-type": "application/json",
                accept: "application/json, text/event-stream",
            },
            payload: { jsonrpc: "2.0", id: ++id, method, params },
        });
        expect(response.statusCode).toBe(200);
        return response.json().result;
    };
    const tool = (secret: string, name: string, args: object) =>
        call(secret, "tools/call", {
            name,
            arguments: { projectId: project.id, ...args },
        }) as Promise<{
            isError?: boolean;
            structuredContent?: Record<string, unknown>;
            content: { text: string }[];
        }>;
    return { account, project, user, token, call, tool };
}

const SIGNUP = { name: "Signed up", kind: "event", eventName: "signup" };

describe("the tool list", () => {
    it("is the same for every token: every read tool and every write tool, and nothing that deletes", async () => {
        const { token, call } = await setUp();
        for (const secret of [await token("read"), await token("manage")]) {
            const tools = (await call(secret, "tools/list", {})).tools as {
                name: string;
                annotations?: Record<string, boolean>;
            }[];
            expect(tools.map((tool) => tool.name).sort()).toEqual(
                [...READ_TOOLS, ...WRITE_TOOLS].sort(),
            );
            for (const name of WRITE_TOOLS)
                expect(tools.find((tool) => tool.name === name)?.annotations?.destructiveHint).toBe(
                    false,
                );
            expect(tools.some((tool) => tool.name.startsWith("delete"))).toBe(false);
        }
    });
});

describe("the project tool", () => {
    const create = (
        call: Awaited<ReturnType<typeof setUp>>["call"],
        secret: string,
        args: object,
    ) => call(secret, "tools/call", { name: "create_project", arguments: args });

    it("creates a project in the token's account, with the write key its install needs", async () => {
        const { token, call, account } = await setUp();
        const result = await create(call, await token("manage"), { name: "  Shop  ", kind: "web" });
        expect(result.isError).toBeUndefined();
        expect(result.structuredContent).toMatchObject({ name: "Shop", kind: "web" });
        const made = await prisma.project.findUniqueOrThrow({
            where: { id: result.structuredContent.id },
        });
        expect(made).toMatchObject({
            accountId: account.id,
            writeKey: result.structuredContent.writeKey,
        });
        expect(made.writeKey).toMatch(/^wk_/);
    });

    it("carries the dashboard's messages", async () => {
        const { token, call, account } = await setUp();
        const secret = await token("manage");
        expect(await create(call, secret, { name: " ", kind: "web" })).toMatchObject({
            isError: true,
            content: [{ text: "Name is required, up to 80 characters" }],
        });
        expect((await create(call, secret, { name: "Shop", kind: "desktop" })).isError).toBe(true);
        expect(await prisma.project.count({ where: { accountId: account.id } })).toBe(1);
    });
});

describe("the goal tools", () => {
    it("create a goal for a manage token, and start its 90-day count", async () => {
        const { token, tool, project } = await setUp();
        const result = await tool(await token("manage"), "create_goal", SIGNUP);
        expect(result.isError).toBeUndefined();
        expect(result.structuredContent).toMatchObject({
            name: "Signed up",
            kind: "event",
            eventName: "signup",
            filling: true,
        });
        expect(await prisma.goal.count({ where: { projectId: project.id } })).toBe(1);
        expect(fill).toHaveBeenCalledTimes(1);
    });

    it("a made goal links to it", async () => {
        const { token, tool, project } = await setUp();
        const result = await tool(await token("manage"), "create_goal", SIGNUP);
        const link = `https://analyticstrend.com/projects/${project.id}/goals?goal=${result.structuredContent!.id}`;
        expect(result.structuredContent).toMatchObject({ link });
        expect(result.content[0]!.text.endsWith(`\n\nOpen in the dashboard: ${link}`)).toBe(true);
    });

    it("count again when a rule changes, and not for a rename alone", async () => {
        const { token, tool } = await setUp();
        const secret = await token("manage");
        const goalId = (await tool(secret, "create_goal", SIGNUP)).structuredContent!.id as string;
        fill.mockClear();

        await tool(secret, "update_goal", { goalId, ...SIGNUP, name: "Signups" });
        expect(fill).not.toHaveBeenCalled();
        const changed = await tool(secret, "update_goal", {
            goalId,
            name: "Thank you",
            kind: "page",
            path: "/thank-you",
        });
        expect(changed.structuredContent).toMatchObject({ kind: "page", path: "/thank-you" });
        expect(fill).toHaveBeenCalledTimes(1);
    });

    // An AI client makes and changes screen goals on an app.
    it("make and change a screen goal on an app", async () => {
        const { project, token, tool } = await setUp();
        await prisma.project.update({ where: { id: project.id }, data: { kind: "app" } });
        const secret = await token("manage");
        const made = await tool(secret, "create_goal", {
            name: "Opened Settings",
            kind: "screen",
            screen: "Settings",
        });
        expect(made.structuredContent).toMatchObject({ kind: "screen", screen: "Settings" });
        const changed = await tool(secret, "update_goal", {
            goalId: made.structuredContent!.id,
            name: "Any settings",
            kind: "screen",
            screen: "Settings*",
        });
        expect(changed.structuredContent).toMatchObject({ kind: "screen", screen: "Settings*" });
    });

    it("make a goal with revenue, in one currency", async () => {
        const { token, tool } = await setUp();
        const made = await tool(await token("manage"), "create_goal", {
            name: "Purchase",
            kind: "event",
            eventName: "checkout_completed",
            revenueKey: "amount",
            revenueCurrency: "USD",
        });
        expect(made.structuredContent).toMatchObject({
            revenueKey: "amount",
            revenueCurrency: "USD",
        });
    });

    it("carry the dashboard's messages", async () => {
        const { token, tool } = await setUp();
        const secret = await token("manage");
        expect(
            await tool(secret, "create_goal", { name: "Bad", kind: "page", path: "/a*/b" }),
        ).toMatchObject({
            isError: true,
            content: [{ text: "A * may only end a page, to match everything under it." }],
        });
        await tool(secret, "create_goal", SIGNUP);
        expect(await tool(secret, "create_goal", SIGNUP)).toMatchObject({
            isError: true,
            content: [{ text: "A goal named “Signed up” already exists." }],
        });
    });
});

describe("the funnel tools", () => {
    it("create and change a funnel, and refuse an 11th", async () => {
        const { token, tool, project } = await setUp();
        const secret = await token("manage");
        const a = (await tool(secret, "create_goal", SIGNUP)).structuredContent!.id as string;
        const b = (
            await tool(secret, "create_goal", { name: "Paid", kind: "event", eventName: "paid" })
        ).structuredContent!.id as string;

        const made = await tool(secret, "create_funnel", {
            name: "Signup to paid",
            goalIds: [a, b],
            window: "7d",
        });
        expect(made.structuredContent).toMatchObject({
            name: "Signup to paid",
            goalIds: [a, b],
            window: "7d",
        });
        const changed = await tool(secret, "update_funnel", {
            funnelId: made.structuredContent!.id,
            name: "Signup to paid",
            goalIds: [a, b],
            window: "1d",
        });
        expect(changed.structuredContent).toMatchObject({ window: "1d" });

        for (let i = 1; i < 10; i++)
            await prisma.funnel.create({
                data: { projectId: project.id, name: `f${i}`, goalIds: [a, b], window: "1d" },
            });
        expect(
            await tool(secret, "create_funnel", {
                name: "Eleventh",
                goalIds: [a, b],
                window: "1d",
            }),
        ).toMatchObject({
            isError: true,
            content: [{ text: "A project can have at most 10 funnels." }],
        });
    });
});

describe("who may write", () => {
    it("a read token may not, and is told how to get one that can", async () => {
        const { token, tool, project } = await setUp();
        expect(await tool(await token("read"), "create_goal", SIGNUP)).toMatchObject({
            isError: true,
            content: [
                {
                    text: "This token can only read. Make one that can create projects and change goals and funnels under Account → Access tokens.",
                },
            ],
        });
        expect(await prisma.goal.count({ where: { projectId: project.id } })).toBe(0);
    });

    it("a read token may not create a project", async () => {
        const { token, call, account } = await setUp();
        const refused = await call(await token("read"), "tools/call", {
            name: "create_project",
            arguments: { name: "Shop", kind: "web" },
        });
        expect(refused.isError).toBe(true);
        expect(await prisma.project.count({ where: { accountId: account.id } })).toBe(1);
    });

    it("a manage token stops writing the moment its owner becomes Read", async () => {
        const { token, tool, call, project, user, account } = await setUp();
        const secret = await token("manage");
        expect((await tool(secret, "create_goal", SIGNUP)).isError).toBeUndefined();

        await prisma.membership.update({
            where: { userId_accountId: { userId: user.id, accountId: account.id } },
            data: { role: "read" },
        });
        const refused = await tool(secret, "create_goal", {
            name: "Paid",
            kind: "event",
            eventName: "paid",
        });
        expect(refused.isError).toBe(true);
        expect(await prisma.goal.count({ where: { projectId: project.id } })).toBe(1);
        expect((await tool(secret, "list_goals", {})).isError).toBeUndefined();

        const noProject = await call(secret, "tools/call", {
            name: "create_project",
            arguments: { name: "Shop", kind: "web" },
        });
        expect(noProject.isError).toBe(true);
        expect(await prisma.project.count({ where: { accountId: account.id } })).toBe(1);
    });
});

describe("a member's projects, through MCP", () => {
    // The writer's list has Site only; B is the account's too, off their list.
    async function withUnlisted() {
        const seeded = await setUp();
        const unlisted = await prisma.project.create({
            data: {
                name: "B",
                kind: "web",
                writeKey: `wk_mcp_write_b_${seeded.account.id}`,
                accountId: seeded.account.id,
            },
        });
        const listed = async (secret: string) => {
            const answer = await seeded.call(secret, "tools/call", {
                name: "list_projects",
                arguments: {},
            });
            return (answer.structuredContent.projects as { name: string }[])
                .map(({ name }) => name)
                .sort();
        };
        return { ...seeded, unlisted, listed };
    }

    it("list_projects lists only the projects on the member's list", async () => {
        const { token, listed } = await withUnlisted();
        expect(await listed(await token("read"))).toEqual(["Site"]);
    });

    it("a report on a project off the list is refused as an unknown project", async () => {
        const { token, tool, unlisted } = await withUnlisted();
        const answer = await tool(await token("read"), "get_overview", { projectId: unlisted.id });
        expect(answer.isError).toBe(true);
    });

    it("a project the member creates joins their list", async () => {
        const { token, listed, call } = await withUnlisted();
        const secret = await token("manage");
        const made = await call(secret, "tools/call", {
            name: "create_project",
            arguments: { name: "C", kind: "web" },
        });
        expect(made.isError).toBeFalsy();
        expect(await listed(secret)).toEqual(["C", "Site"]);
    });
});
