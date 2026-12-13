import { afterAll, afterEach, beforeEach, describe, expect, it } from "vitest";
import { hashPassword } from "../accounts/auth.ts";
import { buildApp, type AppOptions } from "../app.ts";
import { prisma } from "../db.ts";
import { injectSignIn } from "../two-factor/test-sign-in.ts";
import { testPlugin } from "./test-plugin.ts";

// A plug-in can set how many members an account may have. On a self-hosted
// copy, which sets none of its own, a team is otherwise never full.

const DOMAIN = "@plugin-members.test";
const NAME = "vitest-plugin-members";
const apps: ReturnType<typeof buildApp>[] = [];
const appWith = (options: AppOptions = {}) => {
    const app = buildApp({ sendMail: async () => "sent", ...options });
    apps.push(app);
    return app;
};

async function clean() {
    await prisma.user.deleteMany({ where: { email: { endsWith: DOMAIN } } });
    await prisma.account.deleteMany({ where: { name: { startsWith: NAME } } });
}
const edition = process.env.EDITION;
beforeEach(async () => {
    // A self-hosted copy: the core's own limit is the hosted trial's, so any
    // limit seen here is the plug-in's.
    process.env.EDITION = "self-hosted";
    await clean();
});
afterEach(() => {
    process.env.EDITION = edition;
});
afterAll(async () => {
    await clean();
    await Promise.all(apps.map((app) => app.close()));
    await prisma.$disconnect();
});

async function adminSession(app: ReturnType<typeof buildApp>) {
    const account = await prisma.account.create({ data: { name: NAME } });
    await prisma.user.create({
        data: {
            email: `admin${DOMAIN}`,
            passwordHash: await hashPassword("a-long-enough-password"),
            emailConfirmedAt: new Date(),
            memberships: { create: { accountId: account.id, role: "admin" } },
        },
    });
    const response = await injectSignIn(app, {
        headers: { "content-type": "application/json" },
        payload: { email: `admin${DOMAIN}`, password: "a-long-enough-password" },
    });
    const site = await prisma.project.create({
        data: {
            name: "site",
            kind: "web",
            writeKey: `wk_plugin_members_${account.id}`,
            accountId: account.id,
        },
    });
    return {
        accountId: account.id,
        projectId: site.id,
        cookie: response.headers["set-cookie"] as string,
    };
}

const invite = (
    app: ReturnType<typeof buildApp>,
    session: { accountId: string; projectId: string; cookie: string },
    who: string,
) =>
    app.inject({
        method: "POST",
        url: `/api/accounts/${session.accountId}/invitations`,
        headers: { cookie: session.cookie },
        payload: {
            email: `${who}${DOMAIN}`,
            role: "read",
            confirmExternal: true,
            projects: [session.projectId],
        },
    });

describe("a plug-in's allowance of members", () => {
    it("refuses the invitation that would pass it, saying the limit", async () => {
        const app = appWith({ plugins: [testPlugin({}, { memberAllowance: async () => 3 })] });
        const session = await adminSession(app);
        expect((await invite(app, session, "one")).statusCode).toBe(201);
        expect((await invite(app, session, "two")).statusCode).toBe(201);
        const third = await invite(app, session, "three");
        expect(third.statusCode).toBe(409);
        // The plug-in's limit, in words that say nothing of a trial.
        expect(third.json().error).toBe(
            "This account holds at most 3 people, counting open invitations. Revoke an invitation or remove a member first.",
        );
    });

    it("is none with no plug-ins: a self-hosted team is never full", async () => {
        const app = appWith();
        const session = await adminSession(app);
        for (const who of ["a", "b", "c", "d", "e", "f"])
            expect((await invite(app, session, who)).statusCode).toBe(201);
    });

    it("is none when the plug-in fails", async () => {
        const app = appWith({
            plugins: [
                testPlugin(
                    {},
                    {
                        memberAllowance: async () => {
                            throw new Error("boom");
                        },
                    },
                ),
            ],
        });
        const session = await adminSession(app);
        for (const who of ["a", "b", "c"])
            expect((await invite(app, session, who)).statusCode).toBe(201);
    });
});
