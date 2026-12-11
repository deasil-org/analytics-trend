import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { hashPassword } from "../accounts/auth.ts";
import { buildApp } from "../app.ts";
import { prisma } from "../db.ts";
import { createToken } from "../tokens/tokens.ts";
import { listEveryProject } from "../test-utils/member-projects.ts";

// A project too large to describe in time is a clear refusal, not an error
// the AI cannot read. The describing itself is stood in for here; its own
// timeout is tested with the real queries in describe.test.ts.
vi.mock("./describe.ts", async (original) => ({
    ...(await original<typeof import("./describe.ts")>()),
    describeProject: async () => {
        const { DescribeTimedOut } = await original<typeof import("./describe.ts")>();
        throw new DescribeTimedOut();
    },
}));

const DOMAIN = "@mcp-describe-timeout.test";
const ACCOUNT = "vitest-mcp-describe-timeout";
const app = buildApp({ fillGoal: async () => {} });
let projectId: string;
let secret: string;

async function clean() {
    await prisma.user.deleteMany({ where: { email: { endsWith: DOMAIN } } });
    await prisma.account.deleteMany({ where: { name: { startsWith: ACCOUNT } } });
}

beforeAll(async () => {
    await clean();
    const account = await prisma.account.create({ data: { name: ACCOUNT } });
    const project = await prisma.project.create({
        data: {
            name: "Big",
            kind: "web",
            writeKey: "wk_mcp_describe_timeout",
            accountId: account.id,
        },
    });
    projectId = project.id;
    const user = await prisma.user.create({
        data: {
            email: `reader${DOMAIN}`,
            passwordHash: await hashPassword("a-long-enough-password"),
            memberships: { create: { accountId: account.id, role: "read", tokensAllowed: true } },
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
});

afterAll(async () => {
    await clean();
    await app.close();
    await prisma.$disconnect();
});

describe("describe_project timing out", () => {
    it("answers with a refusal that says what to use instead", async () => {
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
        const result = response.json().result as { isError?: boolean; content: { text: string }[] };
        expect(result.isError).toBe(true);
        expect(result.content[0]!.text).toMatch(/too many events to describe/);
        expect(result.content[0]!.text).toMatch(/get_breakdown/);
    });
});
