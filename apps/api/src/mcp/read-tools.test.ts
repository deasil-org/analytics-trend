import { Writable } from "node:stream";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { hashPassword } from "../accounts/auth.ts";
import { buildApp } from "../app.ts";
import { prisma } from "../db.ts";
import { createToken } from "../tokens/tokens.ts";
import { injectSignIn } from "../two-factor/test-sign-in.ts";
import { listEveryProject } from "../test-utils/member-projects.ts";

// The read tools: each answers what its report route
// answers for the same question, never an identifier, and a funnel step
// under 5 visitors stays withheld.

const DOMAIN = "@mcp-read.test";
const ACCOUNT = "vitest-mcp-read";
const PASSWORD = "a-long-enough-password";
const DAY = 86_400_000;

const lines: string[] = [];
const logStream = new Writable({
    write(chunk, _encoding, done) {
        lines.push(String(chunk));
        done();
    },
});
const app = buildApp({ fillGoal: async () => {}, logStream });

// Distinctive, so an answer carrying one is found by a plain search.
const ids = Array.from({ length: 8 }, (_, i) => `anon-mcp-read-${i}-zq7`);
let seed: {
    webId: string;
    extId: string;
    appId: string;
    otherId: string;
    goalId: string;
    funnelId: string;
    secret: string;
    cookie: string;
};

async function clean() {
    await prisma.user.deleteMany({ where: { email: { endsWith: DOMAIN } } });
    await prisma.account.deleteMany({ where: { name: { startsWith: ACCOUNT } } });
}

beforeAll(async () => {
    await clean();
    const account = await prisma.account.create({ data: { name: ACCOUNT } });
    // The same login is a member of a second account: a token for the first
    // must still not reach it.
    const second = await prisma.account.create({ data: { name: `${ACCOUNT}-second` } });
    const created = new Date(Date.now() - 30 * DAY);
    const web = await prisma.project.create({
        data: {
            name: "Site",
            kind: "web",
            writeKey: "wk_mcp_read_web",
            accountId: account.id,
            createdAt: created,
        },
    });
    const ext = await prisma.project.create({
        data: {
            name: "Ext",
            kind: "extension",
            writeKey: "wk_mcp_read_ext",
            accountId: account.id,
            createdAt: created,
        },
    });
    const appProject = await prisma.project.create({
        data: {
            name: "App",
            kind: "app",
            writeKey: "wk_mcp_read_app",
            accountId: account.id,
            createdAt: created,
        },
    });
    const other = await prisma.project.create({
        data: {
            name: "Other",
            kind: "web",
            writeKey: "wk_mcp_read_other",
            accountId: second.id,
            createdAt: created,
        },
    });
    const user = await prisma.user.create({
        data: {
            email: `writer${DOMAIN}`,
            passwordHash: await hashPassword(PASSWORD),
            memberships: {
                create: [
                    { accountId: account.id, role: "write", tokensAllowed: true },
                    { accountId: second.id, role: "admin" },
                ],
            },
        },
    });

    const day = new Date(new Date(Date.now() - 2 * DAY).toISOString().slice(0, 10));
    await prisma.userDay.createMany({
        data: ids.map((anonymousId, i) => ({
            projectId: web.id,
            anonymousId,
            day,
            firstSeen: true,
            country: i < 5 ? "CA" : "US",
            browser: i % 2 ? "Firefox" : "Chrome",
            channel: "Direct",
            source: "(direct)",
            entryPath: "/pricing",
        })),
    });
    const at = (minutes: number) => new Date(day.getTime() + 12 * 3_600_000 + minutes * 60_000);
    await prisma.event.createMany({
        data: [
            ...ids.map((anonymousId) => ({
                projectId: web.id,
                name: "page_view",
                anonymousId,
                ts: at(0),
                props: { $path: "/pricing" },
                client: "web",
                clientVersion: "0.5.0",
            })),
            ...ids.slice(0, 6).map((anonymousId) => ({
                projectId: web.id,
                name: "signup_started",
                anonymousId,
                ts: at(5),
                props: {},
                client: "web",
                clientVersion: "0.5.0",
            })),
            ...ids.slice(0, 3).map((anonymousId) => ({
                projectId: web.id,
                name: "signup_completed",
                anonymousId,
                ts: at(10),
                props: {},
                client: "web",
                clientVersion: "0.5.0",
            })),
        ],
    });
    const started = await prisma.goal.create({
        data: {
            projectId: web.id,
            name: "Signup started",
            kind: "event",
            eventName: "signup_started",
        },
    });
    const completed = await prisma.goal.create({
        data: {
            projectId: web.id,
            name: "Signup completed",
            kind: "event",
            eventName: "signup_completed",
        },
    });
    const funnel = await prisma.funnel.create({
        data: {
            projectId: web.id,
            name: "Signup",
            goalIds: [started.id, completed.id],
            window: "1d",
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
    const login = await injectSignIn(app, {
        payload: { email: `writer${DOMAIN}`, password: PASSWORD },
    });
    // The session's account is the first, the token's too.
    seed = {
        webId: web.id,
        extId: ext.id,
        appId: appProject.id,
        otherId: other.id,
        goalId: started.id,
        funnelId: funnel.id,
        secret: made.secret,
        cookie: login.headers["set-cookie"] as string,
    };
});

afterAll(async () => {
    await clean();
    await app.close();
    await prisma.$disconnect();
});

let rpcId = 0;
async function tool(name: string, args: Record<string, unknown>, secret = seed.secret) {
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
            id: ++rpcId,
            method: "tools/call",
            params: { name, arguments: args },
        },
    });
    expect(response.statusCode).toBe(200);
    return response.json().result as {
        isError?: boolean;
        structuredContent?: unknown;
        content: { text: string }[];
    };
}

async function route(path: string) {
    const response = await app.inject({
        method: "GET",
        url: `/api/projects/${seed.webId}/${path}`,
        headers: { cookie: seed.cookie },
    });
    expect(response.statusCode).toBe(200);
    return response.json();
}

// Each tool beside the route it must agree with.
const PAIRS: [string, () => Record<string, unknown>, () => string][] = [
    ["get_overview", () => ({ projectId: seed.webId, range: "7" }), () => "overview?range=7"],
    [
        "get_breakdown",
        () => ({ projectId: seed.webId, range: "7", by: "country" }),
        () => "breakdown?dimension=country&range=7",
    ],
    [
        "get_breakdown",
        () => ({ projectId: seed.webId, range: "7", by: "browser", filters: ["country:CA"] }),
        () => "breakdown?dimension=browser&range=7&filter=country:CA",
    ],
    [
        "get_breakdown",
        () => ({ projectId: seed.webId, range: "7", by: "language", filters: ["country:CA"] }),
        () => "breakdown?dimension=language&range=7&filter=country:CA",
    ],
    [
        "get_breakdown",
        () => ({ projectId: seed.webId, range: "7", by: "country", filters: ["language:pt"] }),
        () => "breakdown?dimension=country&range=7&filter=language:pt",
    ],
    // By version, under a version filter: both in one call, as the MCP limit is per minute.
    [
        "get_breakdown",
        () => ({ projectId: seed.webId, range: "7", by: "version", filters: ["version:2.4.0"] }),
        () => "breakdown?dimension=version&range=7&filter=version:2.4.0",
    ],
    [
        "get_breakdown",
        () => ({ projectId: seed.webId, range: "7", by: "entry_pages" }),
        () => "breakdown?dimension=entry&range=7",
    ],
    // A tag of the landing link, with a goal: one call, as the MCP limit is per minute.
    [
        "get_breakdown",
        () => ({ projectId: seed.webId, range: "7", by: "medium", goalId: seed.goalId }),
        () => `breakdown?dimension=medium&range=7&goal=${seed.goalId}`,
    ],
    [
        "get_breakdown",
        () => ({ projectId: seed.webId, range: "7", by: "pages" }),
        () => "pages?range=7",
    ],
    ["get_events", () => ({ projectId: seed.webId, range: "7" }), () => "events?range=7"],
    ["get_goals", () => ({ projectId: seed.webId, range: "7" }), () => "goals/report?range=7"],
    ["list_goals", () => ({ projectId: seed.webId }), () => "goals"],
    ["list_funnels", () => ({ projectId: seed.webId }), () => "funnels"],
    [
        "get_funnel",
        () => ({ projectId: seed.webId, range: "7", funnelId: seed.funnelId }),
        () => `funnels/report?range=7&funnel=${seed.funnelId}`,
    ],
    [
        "get_retention",
        () => ({ projectId: seed.webId, filters: ["country:CA"] }),
        () => "retention?filter=country:CA",
    ],
    [
        "get_journeys",
        () => ({ projectId: seed.webId, range: "7" }),
        () => "journeys?range=7&mode=entry",
    ],
    [
        "get_journeys",
        () => ({
            projectId: seed.webId,
            range: "7",
            mode: "after",
            step: "/pricing",
            through: ["/pricing"],
        }),
        () => "journeys?range=7&mode=after&step=%2Fpricing&through=%2Fpricing",
    ],
    [
        "get_journeys",
        () => ({
            projectId: seed.webId,
            range: "7",
            mode: "before",
            goalId: seed.goalId,
            pagesOnly: true,
        }),
        () => `journeys?range=7&mode=before&goal=${seed.goalId}&pages=1`,
    ],
    [
        "get_journeys",
        () => ({ projectId: seed.webId, range: "7", depth: 8, rows: 3, hide: ["search", "/"] }),
        () => "journeys?range=7&mode=entry&depth=8&rows=3&hide=search&hide=%2F",
    ],
];

describe("the read tools", () => {
    it.each(PAIRS)("%s answers what its route answers", async (name, args, path) => {
        const result = await tool(name, args());
        expect(result.isError).toBeUndefined();
        const { link, ...rest } = result.structuredContent as { link: string };
        expect(link.startsWith("https://analyticstrend.com/projects")).toBe(true);
        expect(rest).toEqual(await route(path()));
        expect(JSON.parse(result.content[0]!.text.split("\n\n")[0]!)).toEqual(
            result.structuredContent,
        );
    });

    it("every read tool's answer links to its page, and its text ends with the link", async () => {
        // A token of its own: the limit is per token, per minute.
        const user = await prisma.user.findFirstOrThrow({
            where: { email: `writer${DOMAIN}` },
            include: { memberships: true },
        });
        const accountId = user.memberships.find(
            (membership) => membership.role === "write",
        )!.accountId;
        const made = await createToken({
            userId: user.id,
            accountId,
            name: "links",
            kind: "read",
            expiry: "1w",
            now: new Date(),
        });
        if (!made.ok) throw new Error(made.error);
        const base = `https://analyticstrend.com/projects/${seed.webId}`;
        const cases: [string, Record<string, unknown>, string][] = [
            ["get_overview", { range: "7" }, `${base}?range=7`],
            [
                "get_breakdown",
                { range: "7", by: "browser", filters: ["country:CA"] },
                `${base}/devices?view=browser&range=7&filter=country%3ACA`,
            ],
            ["get_events", {}, `${base}/events`],
            ["get_goals", {}, `${base}/goals`],
            ["list_goals", {}, `${base}/goals`],
            ["list_funnels", {}, `${base}/funnels`],
            ["get_funnel", { funnelId: seed.funnelId }, `${base}/funnels?funnel=${seed.funnelId}`],
            ["get_retention", { filters: ["country:CA"] }, `${base}/retention?filter=country%3ACA`],
            [
                "get_journeys",
                { mode: "after", step: "/pricing", pagesOnly: true },
                `${base}/journeys?mode=after&step=%2Fpricing&pages=1`,
            ],
        ];
        for (const [name, args, link] of cases) {
            const result = await tool(name, { projectId: seed.webId, ...args }, made.secret);
            expect(result.structuredContent).toMatchObject({ link });
            expect(result.content[0]!.text.endsWith(`\n\nOpen in the dashboard: ${link}`)).toBe(
                true,
            );
        }
    });

    it("carries the route's own messages for a bad question", async () => {
        const badDay = await tool("get_overview", {
            projectId: seed.webId,
            from: "2026-13-01",
            to: "2026-13-02",
        });
        expect(badDay).toMatchObject({
            isError: true,
            content: [{ text: "from must be a date (YYYY-MM-DD)" }],
        });
        const region = await tool("get_breakdown", { projectId: seed.webId, by: "region" });
        expect(region).toMatchObject({
            isError: true,
            content: [{ text: "dimension region needs a filter on country" }],
        });
    });

    it("says the Pages report has no goal columns, rather than ignoring a goal", async () => {
        expect(
            await tool("get_breakdown", {
                projectId: seed.webId,
                by: "pages",
                goalId: seed.goalId,
            }),
        ).toMatchObject({
            isError: true,
            content: [
                {
                    text: "The Pages report has no goal columns. Use by: entry_pages for conversions by the page each visit began on.",
                },
            ],
        });
    });

    it("does not reach a project outside the token's account, even one its owner belongs to", async () => {
        expect(await tool("get_overview", { projectId: seed.otherId })).toMatchObject({
            isError: true,
            content: [{ text: "No such project" }],
        });
        expect(await tool("get_overview", { projectId: "nope" })).toMatchObject({
            isError: true,
            content: [{ text: "No such project" }],
        });
    });

    it.each(["pages", "entry_pages", "channel", "source", "campaign", "referrer"])(
        "refuses %s for an app, naming its kind",
        async (by) => {
            expect(await tool("get_breakdown", { projectId: seed.appId, by })).toMatchObject({
                isError: true,
                content: [
                    {
                        text: "Pages, sources and referrals are reports for websites, and this project is an app.",
                    },
                ],
            });
        },
    );

    it.each(["pages", "entry_pages", "channel", "source", "campaign", "referrer"])(
        "refuses %s for an extension",
        async (by) => {
            expect(await tool("get_breakdown", { projectId: seed.extId, by })).toMatchObject({
                isError: true,
                content: [
                    {
                        text: "Pages, sources and referrals are reports for websites, and this project is an extension.",
                    },
                ],
            });
        },
    );

    it("answers country and device breakdowns for an extension", async () => {
        expect(
            (await tool("get_breakdown", { projectId: seed.extId, by: "country" })).isError,
        ).toBeUndefined();
    });
});

describe("list_projects", () => {
    // An AI client knows which projects have a Versions report.
    it("says whether each project has versions", async () => {
        const result = await tool("list_projects", {});
        const projects = (
            result.structuredContent as { projects: { id: string; hasVersions: boolean }[] }
        ).projects;
        expect(projects.find((project) => project.id === seed.webId)?.hasVersions).toBe(false);
        expect(projects.find((project) => project.id === seed.extId)?.hasVersions).toBe(true);
        expect((result.structuredContent as { link: string }).link).toBe(
            "https://analyticstrend.com/projects",
        );
        expect(projects.find((project) => project.id === seed.webId)).toMatchObject({
            link: `https://analyticstrend.com/projects/${seed.webId}`,
        });
    });
});

describe("what the read tools never show", () => {
    it("no tool's answer holds a visitor's identifier", async () => {
        const answers = await Promise.all([
            ...PAIRS.map(([name, args]) => tool(name, args())),
            tool("list_projects", {}),
        ]);
        const text = JSON.stringify(answers);
        for (const id of ids) expect(text).not.toContain(id);
    });

    it("a funnel step reached by fewer than 5 visitors comes back withheld, with no count", async () => {
        const result = await tool("get_funnel", {
            projectId: seed.webId,
            range: "7",
            funnelId: seed.funnelId,
        });
        const steps = (
            result.structuredContent as { steps: { visitors: number | null; withheld: boolean }[] }
        ).steps;
        expect(steps[0]).toMatchObject({ visitors: 6, withheld: false });
        expect(steps[1]).toMatchObject({ visitors: null, withheld: true });
    });

    it("logs each call by its tool, and none of its arguments' values", async () => {
        lines.length = 0;
        await tool("get_breakdown", {
            projectId: seed.webId,
            by: "browser",
            filters: ["country:CA"],
        });
        const call = lines.find((line) => line.includes('"mcp call"'));
        expect(call).toContain('"tool":"get_breakdown"');
        expect(call).not.toContain("country:CA");
        expect(call).not.toContain(seed.secret);
    });
});

describe("describe_project and the Storage setting", () => {
    it("describe_project says whether storage is on", async () => {
        // A token of its own: the limit is per token, per minute.
        const user = await prisma.user.findFirstOrThrow({
            where: { email: `writer${DOMAIN}` },
            include: { memberships: true },
        });
        const accountId = user.memberships.find(
            (membership) => membership.role === "write",
        )!.accountId;
        const made = await createToken({
            userId: user.id,
            accountId,
            name: "storage",
            kind: "read",
            expiry: "1w",
            now: new Date(),
        });
        if (!made.ok) throw new Error(made.error);
        const describe = (projectId: string) =>
            tool("describe_project", { projectId }, made.secret);
        const off = await describe(seed.webId);
        expect(off.structuredContent).toMatchObject({ storage: "off" });
        await prisma.project.update({ where: { id: seed.webId }, data: { storage: true } });
        const on = await describe(seed.webId);
        await prisma.project.update({ where: { id: seed.webId }, data: { storage: false } });
        expect(on.structuredContent).toMatchObject({ storage: "on" });
        const ext = await describe(seed.extId);
        expect(ext.structuredContent).not.toHaveProperty("storage");
    });
});
