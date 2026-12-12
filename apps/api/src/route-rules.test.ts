import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { atLeast, isRole, type Role } from "./accounts/access.ts";
import { hashPassword } from "./accounts/auth.ts";
import { buildApp } from "./app.ts";
import { prisma } from "./db.ts";
import { ROUTE_RULES } from "./route-rules.ts";
import { sealSecret } from "./two-factor/crypto.ts";
import { injectSignIn } from "./two-factor/test-sign-in.ts";
import { listEveryProject } from "./test-utils/member-projects.ts";

const PASSWORD = "a-long-enough-password";
type Caller = "outsider" | Role;
const CALLERS = ["outsider", "read", "write", "admin"] as const;

// A resolver that finds nothing, so the matrix never touches real DNS; no
// network for imports either, and no import ever runs.
const app = buildApp({
    resolveTxt: async () => [],
    imports: {
        fetch: (async () => {
            throw new Error("no network in the route matrix");
        }) as typeof fetch,
        run: async () => {},
    },
});
const cookies = {} as Record<Caller, string>;
const userIds = {} as Record<Caller, string>;
let accountId = "";
let projectId = "";
// For the routes only an app has, which answer a website 404.
let appProjectId = "";
const appOnly = (path: string) => path.endsWith("/screens");

async function clean() {
    await prisma.user.deleteMany({ where: { email: { endsWith: "@rules.test" } } });
    await prisma.account.deleteMany({ where: { name: { startsWith: "vitest-rules" } } });
}

async function freshProject(kind = "web"): Promise<string> {
    const project = await prisma.project.create({
        data: { name: "rules", kind, writeKey: `wk_rules_${randomUUID()}`, accountId },
    });
    // On the read and write callers' lists, so each answers by role alone.
    await listEveryProject(accountId);
    return project.id;
}

async function freshGoal(projectId: string): Promise<string> {
    const goal = await prisma.goal.create({
        data: { projectId, name: randomUUID(), kind: "event", eventName: "rules" },
    });
    return goal.id;
}

async function freshFunnel(projectId: string): Promise<string> {
    const goalIds = [await freshGoal(projectId), await freshGoal(projectId)];
    const funnel = await prisma.funnel.create({
        data: { projectId, name: randomUUID(), goalIds, window: "1d" },
    });
    return funnel.id;
}

// A Google sign-in waiting for its choice, whose token has expired with no
// way to refresh it, so an Admin's call is answered without any network.
async function freshImport(projectId: string): Promise<string> {
    const sealed = sealSecret(
        JSON.stringify({ kind: "google", tokens: { access: "x", refresh: null, expiresAt: 0 } }),
    );
    const row = await prisma.historyImport.create({
        data: {
            projectId,
            source: "ga4",
            status: "connecting",
            credential: { create: { sealed } },
        },
    });
    return row.id;
}

async function freshInvitation(): Promise<string> {
    const invitation = await prisma.invitation.create({
        data: {
            accountId,
            email: `${randomUUID()}@rules.test`,
            role: "read",
            tokenHash: randomUUID(),
            invitedByEmail: "admin@rules.test",
            expiresAt: new Date(Date.now() + 86_400_000),
        },
    });
    return invitation.id;
}

async function freshMember(): Promise<string> {
    const user = await prisma.user.create({
        data: {
            email: `${randomUUID()}@rules.test`,
            passwordHash: "x",
            memberships: { create: { accountId, role: "read" } },
        },
    });
    return user.id;
}

async function freshDomain(): Promise<string> {
    const row = await prisma.accountDomain.create({
        data: {
            accountId,
            domain: `${randomUUID()}.rules.test`,
            status: "unverified",
            dnsToken: "0".repeat(32),
        },
    });
    return row.domain;
}

// A concrete URL for a route key. A route that destroys what it names gets a
// fresh one for each call, so one role's successful DELETE cannot turn the
// next role's call into a 404 and pass for the wrong reason.
async function urlFor(key: string): Promise<string> {
    const [method, path] = key.split(" ") as [string, string];
    let url = path;
    if (url.startsWith("/api/projects/:id")) {
        const project =
            method === "DELETE" ? await freshProject() : appOnly(path) ? appProjectId : projectId;
        url = url.replace(":id", project);
        // A goal of that same project, so the route is reached rather than 404.
        if (url.includes(":goalId")) url = url.replace(":goalId", await freshGoal(project));
        if (url.includes(":funnelId")) url = url.replace(":funnelId", await freshFunnel(project));
        if (url.includes(":importId")) url = url.replace(":importId", await freshImport(project));
    }
    if (url.startsWith("/api/accounts/:id")) url = url.replace(":id", accountId);
    // The read member: an admin's PATCH with an empty body then fails validation
    // and changes nothing.
    // A reset of a second factor would sign the read member out, so it gets a
    // throwaway member of its own.
    url = url.replace(
        ":userId",
        url.includes("two-factor-reset") ? await freshMember() : userIds.read,
    );
    if (url.includes(":invitationId")) url = url.replace(":invitationId", await freshInvitation());
    if (url.includes(":domain")) url = url.replace(":domain", await freshDomain());
    return url;
}

beforeAll(async () => {
    await clean();
    const passwordHash = await hashPassword(PASSWORD);
    const account = await prisma.account.create({ data: { name: "vitest-rules" } });
    const elsewhere = await prisma.account.create({ data: { name: "vitest-rules-elsewhere" } });
    accountId = account.id;

    for (const caller of CALLERS) {
        const user = await prisma.user.create({
            data: {
                email: `${caller}@rules.test`,
                passwordHash,
                // Confirmed, so the invitation routes answer by role alone.
                emailConfirmedAt: new Date(),
                memberships: {
                    create:
                        caller === "outsider"
                            ? { accountId: elsewhere.id, role: "admin" }
                            : { accountId: account.id, role: caller },
                },
            },
        });
        userIds[caller] = user.id;
        const login = await injectSignIn(app, {
            payload: { email: `${caller}@rules.test`, password: PASSWORD },
        });
        cookies[caller] = login.headers["set-cookie"] as string;
    }

    projectId = await freshProject();
    appProjectId = await freshProject("app");
});

afterAll(async () => {
    await clean();
    await app.close();
    await prisma.$disconnect();
});

async function registeredRoutes(): Promise<string[]> {
    const probe = buildApp();
    const routes: string[] = [];
    probe.addHook("onRoute", (route) => {
        const methods = Array.isArray(route.method) ? route.method : [route.method];
        for (const method of methods) {
            // Fastify adds a HEAD beside every GET; it is the same handler.
            if (method !== "HEAD" && route.url.startsWith("/api/"))
                routes.push(`${method} ${route.url}`);
        }
    });
    await probe.ready();
    await probe.close();
    return routes;
}

describe("ROUTE_RULES", () => {
    it("names every /api route the app registers, and nothing it does not", async () => {
        const registered = await registeredRoutes();

        // Proves the hook saw the routes at all, so an empty list cannot pass.
        expect(registered).toContain("GET /api/me");
        expect(registered.filter((route) => !(route in ROUTE_RULES))).toEqual([]);
        expect(Object.keys(ROUTE_RULES).filter((route) => !registered.includes(route))).toEqual([]);
    });
});

const ROLE_RULED = Object.entries(ROUTE_RULES).filter((entry): entry is [string, Role] =>
    isRole(entry[1]),
);

describe.each(ROLE_RULED)("%s (minimum %s)", (key, minimum) => {
    const [method] = key.split(" ") as [string];
    // Routes naming an account or project in the URL. The others act on the
    // caller's current account, which for the outsider is their own.
    const scoped = key.includes(":id");

    // Every non-GET is sent an empty JSON body. Authorized callers then fail
    // validation (400) or succeed, and neither is a 401, 403 or 404. That keeps
    // the matrix from creating or changing anything it does not mean to.
    async function call(caller: Caller) {
        return app.inject({
            method: method as "GET",
            url: await urlFor(key),
            headers: { cookie: cookies[caller] },
            ...(method === "GET" ? {} : { payload: {} }),
        });
    }

    if (scoped) {
        it("is a 404 for someone outside the account", async () => {
            expect((await call("outsider")).statusCode).toBe(404);
        });
    }

    it.each(["read", "write", "admin"] as const)(
        "answers a %s member as the table says",
        async (caller) => {
            const { statusCode } = await call(caller);
            if (atLeast(caller, minimum)) expect([401, 403, 404]).not.toContain(statusCode);
            else expect(statusCode).toBe(403);
        },
    );
});
