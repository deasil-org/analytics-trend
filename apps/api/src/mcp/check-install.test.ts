import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { buildApp } from "../app.ts";
import { prisma } from "../db.ts";
import { createToken } from "../tokens/tokens.ts";
import { checkInstall } from "./check-install.ts";
import { listEveryProject } from "../test-utils/member-projects.ts";

// check_install: whether events arrived in the last few
// minutes, and which, by name and count alone.

const DOMAIN = "@mcp-install.test";
const ACCOUNT = "vitest-mcp-install";
const MINUTE = 60_000;

const app = buildApp({ fillGoal: async () => {} });
let seed: {
    webId: string;
    extId: string;
    appId: string;
    emptyId: string;
    otherId: string;
    secret: string;
};

async function clean() {
    await prisma.user.deleteMany({ where: { email: { endsWith: DOMAIN } } });
    await prisma.account.deleteMany({ where: { name: { startsWith: ACCOUNT } } });
}

beforeAll(async () => {
    await clean();
    const account = await prisma.account.create({ data: { name: ACCOUNT } });
    const make = (name: string, kind: string) =>
        prisma.project.create({
            data: { name, kind, writeKey: `wk_mcp_install_${name}`, accountId: account.id },
        });
    const web = await make("web", "web");
    const ext = await make("ext", "extension");
    const appProject = await make("app", "app");
    const empty = await make("empty", "web");
    // A project of another account, with an event that arrived just now.
    const second = await prisma.account.create({ data: { name: `${ACCOUNT}-second` } });
    const other = await prisma.project.create({
        data: {
            name: "other",
            kind: "web",
            writeKey: "wk_mcp_install_other",
            accountId: second.id,
        },
    });
    const user = await prisma.user.create({
        data: {
            email: `reader${DOMAIN}`,
            passwordHash: "x",
            locale: "fr",
            memberships: { create: { accountId: account.id, role: "read", tokensAllowed: true } },
        },
    });
    const now = Date.now();
    const event = (projectId: string, name: string, ts: number, createdAt: number) => ({
        projectId,
        name,
        anonymousId: "anon-mcp-install-zq7",
        ts: new Date(ts),
        createdAt: new Date(createdAt),
        props: { secret: "prop-mcp-install-zq7" },
        client: "web",
        clientVersion: "0.7.0",
    });
    await prisma.event.createMany({
        data: [
            event(web.id, "page_view", now - MINUTE, now - MINUTE),
            event(web.id, "page_view", now - 2 * MINUTE, now - 2 * MINUTE),
            event(web.id, "signup", now - 3 * MINUTE, now - 3 * MINUTE),
            // Old by arrival: outside a five-minute window.
            event(web.id, "old_event", now - 30 * MINUTE, now - 30 * MINUTE),
            // The device's clock two hours behind: it arrived just now.
            event(ext.id, "late_clock", now - 120 * MINUTE, now - MINUTE),
            event(other.id, "others_event", now - MINUTE, now - MINUTE),
        ],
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
    seed = {
        webId: web.id,
        extId: ext.id,
        appId: appProject.id,
        emptyId: empty.id,
        otherId: other.id,
        secret: made.secret,
    };
});

afterAll(async () => {
    await clean();
    await app.close();
    await prisma.$disconnect();
});

let rpcId = 0;
async function tool(args: Record<string, unknown>) {
    const response = await app.inject({
        method: "POST",
        url: "/mcp",
        headers: {
            authorization: `Bearer ${seed.secret}`,
            "content-type": "application/json",
            accept: "application/json, text/event-stream",
        },
        payload: {
            jsonrpc: "2.0",
            id: ++rpcId,
            method: "tools/call",
            params: { name: "check_install", arguments: args },
        },
    });
    expect(response.statusCode).toBe(200);
    return response.json().result as {
        isError?: boolean;
        structuredContent?: any;
        content: { text: string }[];
    };
}

describe("check_install", () => {
    it("counts the events that arrived in the window, by name", async () => {
        const result = await tool({ projectId: seed.webId });
        expect(result.isError).toBeUndefined();
        const body = result.structuredContent;
        expect(body.minutes).toBe(5);
        expect(body.arrived).toBe(true);
        expect(body.events).toEqual([
            { name: "page_view", count: 2 },
            { name: "signup", count: 1 },
        ]);
        expect(Math.abs(Date.parse(body.newest) - (Date.now() - MINUTE))).toBeLessThan(30_000);
        expect(body.installGuide).toBeUndefined();
        expect(body.link).toBe(`https://analyticstrend.com/projects/${seed.webId}/setup`);
    });

    it("says nothing arrived, and points to the install guide for the kind", async () => {
        const web = await checkInstall({ id: seed.emptyId, kind: "web" }, 5, new Date(), {
            appUrl: "https://analyticstrend.com",
            locale: "en",
        });
        expect(web).toEqual({
            minutes: 5,
            arrived: false,
            newest: null,
            events: [],
            installGuide: "https://analyticstrend.com/docs/guide/install-web",
        });
        const ext = await checkInstall({ id: seed.emptyId, kind: "extension" }, 5, new Date(), {
            appUrl: "https://analyticstrend.com",
            locale: "de",
        });
        expect(ext.installGuide).toBe("https://analyticstrend.com/docs/de/guide/install-chrome");
        const app = await checkInstall({ id: seed.emptyId, kind: "app" }, 5, new Date(), {
            appUrl: "https://analyticstrend.com",
            locale: "pt",
        });
        expect(app.installGuide).toBe("https://analyticstrend.com/docs/pt/guide/install-app");
        // Through the tool, in the caller's own language (this caller's is French).
        const result = await tool({ projectId: seed.emptyId });
        expect(result.structuredContent.arrived).toBe(false);
        expect(result.structuredContent.installGuide).toBe(
            "https://analyticstrend.com/docs/fr/guide/install-web",
        );
    });

    it("points a self-hosted copy at the published install guide, which it does not serve", async () => {
        process.env.EDITION = "";
        try {
            const web = await checkInstall({ id: seed.emptyId, kind: "web" }, 5, new Date(), {
                appUrl: "https://analytics.example.org",
                locale: "fr",
            });
            expect(web.installGuide).toBe("https://analyticstrend.com/docs/fr/guide/install-web");
        } finally {
            process.env.EDITION = "hosted";
        }
    });

    it("refuses more than 60 minutes", async () => {
        expect((await tool({ projectId: seed.webId, minutes: 61 })).isError).toBe(true);
        expect((await tool({ projectId: seed.webId, minutes: 0 })).isError).toBe(true);
        expect((await tool({ projectId: seed.webId, minutes: 60 })).isError).toBeUndefined();
    });

    it("answers no properties and no identifiers", async () => {
        const result = await tool({ projectId: seed.webId, minutes: 60 });
        const text = result.content[0]!.text + JSON.stringify(result.structuredContent);
        expect(text).not.toContain("anon-mcp-install-zq7");
        expect(text).not.toContain("prop-mcp-install-zq7");
        expect(Object.keys(result.structuredContent.events[0]).sort()).toEqual(["count", "name"]);
    });

    it("counts by arrival, not by the device's clock", async () => {
        const result = await tool({ projectId: seed.extId });
        expect(result.structuredContent.arrived).toBe(true);
        expect(result.structuredContent.events).toEqual([{ name: "late_clock", count: 1 }]);
    });

    it("looks up the caller's language only when nothing arrived", async () => {
        const locale = vi.fn(async () => "fr" as const);
        const docs = { appUrl: "https://analyticstrend.com", locale };
        expect(
            (await checkInstall({ id: seed.webId, kind: "web" }, 5, new Date(), docs)).arrived,
        ).toBe(true);
        expect(locale).not.toHaveBeenCalled();
        expect(
            (await checkInstall({ id: seed.emptyId, kind: "web" }, 5, new Date(), docs))
                .installGuide,
        ).toBe("https://analyticstrend.com/docs/fr/guide/install-web");
        expect(locale).toHaveBeenCalledTimes(1);
    });

    it("does not reach another account's project, though it has events that just arrived, or a project that is not there", async () => {
        const result = await tool({ projectId: seed.otherId });
        expect(result).toMatchObject({ isError: true, content: [{ text: "No such project" }] });
        expect(JSON.stringify(result)).not.toContain("others_event");
        expect((await tool({ projectId: "no-such-project" })).isError).toBe(true);
    });
});
