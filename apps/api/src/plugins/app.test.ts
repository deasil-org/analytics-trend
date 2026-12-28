import { readFileSync } from "node:fs";
import { join } from "node:path";
import { Writable } from "node:stream";
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import { hashPassword } from "../accounts/auth.ts";
import { buildApp, type AppOptions } from "../app.ts";
import { prisma } from "../db.ts";
import type { Mail } from "@analytics-trend/mailer";
import { injectSignIn } from "../two-factor/test-sign-in.ts";
import { type Calls, testPlugin } from "./test-plugin.ts";
import type { MailTransportInput } from "./types.ts";

// The assembled app with a plug-in: its routes exist, and its answers ride on
// /api/me, /api/site and the operator's accounts. With none, nothing does.

const DOMAIN = "@plugin-app.test";
const apps: ReturnType<typeof buildApp>[] = [];
function appWith(options: AppOptions = {}) {
    const app = buildApp({ sendMail: async () => "sent", ...options });
    apps.push(app);
    return app;
}

async function clean() {
    await prisma.user.deleteMany({ where: { email: { endsWith: DOMAIN } } });
    await prisma.account.deleteMany({ where: { name: { startsWith: "vitest-plugin-app" } } });
}
beforeEach(clean);
afterAll(async () => {
    await clean();
    await Promise.all(apps.map((app) => app.close()));
    await prisma.$disconnect();
});

async function member(name: string, isOperator = false) {
    const account = await prisma.account.create({ data: { name: `vitest-plugin-app ${name}` } });
    await prisma.user.create({
        data: {
            email: `${name}${DOMAIN}`,
            passwordHash: await hashPassword("a-long-enough-password"),
            emailConfirmedAt: new Date(),
            isOperator,
            memberships: { create: { accountId: account.id, role: "admin" } },
        },
    });
    return account.id;
}

async function session(app: ReturnType<typeof buildApp>, name: string) {
    const response = await injectSignIn(app, {
        headers: { "content-type": "application/json" },
        payload: { email: `${name}${DOMAIN}`, password: "a-long-enough-password" },
    });
    return response.headers["set-cookie"] as string;
}

describe("a plug-in's routes", () => {
    it("are served with the plug-in, and a 404 without it", async () => {
        const calls: Calls = {};
        expect(
            (
                await appWith({ plugins: [testPlugin(calls)] }).inject({
                    method: "GET",
                    url: "/api/example/ping",
                })
            ).json(),
        ).toEqual({ pong: true });
        expect(
            (await appWith().inject({ method: "GET", url: "/api/example/ping" })).statusCode,
        ).toBe(404);
    });
});

describe("/api/me", () => {
    it("carries the plug-in's view of the account", async () => {
        const accountId = await member("me");
        const app = appWith({ plugins: [testPlugin({})] });
        const me = await app.inject({
            method: "GET",
            url: "/api/me",
            headers: { cookie: await session(app, "me") },
        });
        expect(me.json().plugins).toEqual({ example: { seen: accountId } });
    });

    it("carries nothing with no plug-ins", async () => {
        await member("bare");
        const app = appWith();
        const me = await app.inject({
            method: "GET",
            url: "/api/me",
            headers: { cookie: await session(app, "bare") },
        });
        expect(me.json().plugins).toEqual({});
    });

    it("still answers when a plug-in's view throws", async () => {
        await member("throws");
        const app = appWith({
            plugins: [
                testPlugin(
                    {},
                    {
                        accountView: async () => {
                            throw new Error("boom");
                        },
                    },
                ),
            ],
        });
        const me = await app.inject({
            method: "GET",
            url: "/api/me",
            headers: { cookie: await session(app, "throws") },
        });
        expect(me.statusCode).toBe(200);
        expect(me.json().plugins).toEqual({ example: null });
    });
});

describe("/api/site", () => {
    it("says what each plug-in adds", async () => {
        const app = appWith({ plugins: [testPlugin({})] });
        expect((await app.inject({ method: "GET", url: "/api/site" })).json().plugins).toEqual({
            example: { example: true },
        });
        expect(
            (await appWith().inject({ method: "GET", url: "/api/site" })).json().plugins,
        ).toEqual({});
    });
});

describe("the operator's accounts", () => {
    it("carry each plug-in's column, asked once for the whole list", async () => {
        const operatorAccount = await member("operator", true);
        const otherAccount = await member("other");
        const calls: Calls = {};
        const app = appWith({ plugins: [testPlugin(calls)] });
        const response = await app.inject({
            method: "GET",
            url: "/api/admin/accounts",
            headers: { cookie: await session(app, "operator") },
        });
        const accounts = response.json().accounts as {
            id: string;
            plugins: Record<string, unknown>;
        }[];
        expect(accounts.find((account) => account.id === operatorAccount)?.plugins).toEqual({
            example: { column: operatorAccount },
        });
        expect(accounts.find((account) => account.id === otherAccount)?.plugins).toEqual({
            example: { column: otherAccount },
        });
        expect(calls.adminAccountViews).toHaveLength(1);
    });
});

describe("the API's one sender", () => {
    it("carries the routes' and the background jobs' email over one transport, created once", async () => {
        await member("shared");
        const sent: string[] = [];
        const mailTransport = vi.fn(async () => async (mail: Mail) => {
            sent.push(mail.kind);
            return "sent" as const;
        });
        const app = appWith({
            sendMail: undefined,
            plugins: [{ ...testPlugin({}), mailTransport }],
        });

        await app.inject({
            method: "POST",
            url: "/api/password-reset",
            headers: { "content-type": "application/json" },
            payload: { email: `shared${DOMAIN}` },
        });
        await vi.waitFor(() => expect(sent).toEqual(["reset"]));
        // What index.ts hands the background jobs.
        expect(
            await app.sendMail({
                to: `shared${DOMAIN}`,
                subject: "Your import finished",
                text: "Body",
                kind: "import",
                locale: "en",
            }),
        ).toBe("sent");

        expect(sent).toEqual(["reset", "import"]);
        expect(mailTransport).toHaveBeenCalledTimes(1);
        // Recorded as the routes' email is.
        await vi.waitFor(async () =>
            expect(await prisma.emailLog.count({ where: { to: `shared${DOMAIN}` } })).toBe(2),
        );
        await prisma.emailLog.deleteMany({ where: { to: `shared${DOMAIN}` } });
    });

    it("is the one the API process gives its background jobs", () => {
        const index = readFileSync(join(import.meta.dirname, "..", "index.ts"), "utf8");

        expect(index).toContain("app.sendMail");
        expect(index).not.toContain("commandMail");
    });
});

describe("a plug-in that replaces the mail transport", () => {
    it("logs with its name on every line, as its context's log does", async () => {
        const logged: string[] = [];
        const logStream = new Writable({
            write(chunk, _encoding, done) {
                logged.push(String(chunk));
                done();
            },
        });
        const entry = {
            ...testPlugin({}),
            mailTransport: async (input: MailTransportInput) => {
                input.log.info({}, "transport up");
                return async () => "sent" as const;
            },
        };
        const app = appWith({ sendMail: undefined, plugins: [entry], logStream });

        await app.sendMail({
            to: `nobody${DOMAIN}`,
            subject: "Hello",
            text: "Body",
            kind: "import",
            locale: "en",
        });

        const line = logged
            .map((text) => JSON.parse(text))
            .find((row) => row.msg === "transport up");
        expect(line?.plugin).toBe(entry.name);
        await prisma.emailLog.deleteMany({ where: { to: `nobody${DOMAIN}` } });
    });

    it("carries the API's email, and the record still gets its row", async () => {
        await member("reset");
        const sent: Mail[] = [];
        const entry = {
            ...testPlugin({}),
            mailTransport: async () => async (mail: Mail) => {
                sent.push(mail);
                return "sent" as const;
            },
        };
        const app = appWith({ sendMail: undefined, plugins: [entry] });

        const response = await app.inject({
            method: "POST",
            url: "/api/password-reset",
            headers: { "content-type": "application/json" },
            payload: { email: `reset${DOMAIN}` },
        });

        expect(response.statusCode).toBeLessThan(300);
        // The email follows the response, so wait for the record rather than the reply.
        await vi.waitFor(async () =>
            expect(await prisma.emailLog.count({ where: { to: `reset${DOMAIN}` } })).toBe(1),
        );
        expect(sent.map((mail) => [mail.to, mail.kind])).toEqual([[`reset${DOMAIN}`, "reset"]]);
        const rows = await prisma.emailLog.findMany({ where: { to: `reset${DOMAIN}` } });
        expect(rows.map((row) => [row.kind, row.outcome])).toEqual([["reset", "sent"]]);
        await prisma.emailLog.deleteMany({ where: { to: `reset${DOMAIN}` } });
    });
});
