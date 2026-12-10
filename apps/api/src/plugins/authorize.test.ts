import type { FastifyRequest } from "fastify";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { hashPassword } from "../accounts/auth.ts";
import { buildApp } from "../app.ts";
import { prisma } from "../db.ts";
import { injectSignIn } from "../two-factor/test-sign-in.ts";
import { testPlugin } from "./test-plugin.ts";

// A plug-in's routes ask the core who is signed in and what they may do on an
// account, and get the same answer the core's own routes would.

const DOMAIN = "@plugin-authorize.test";
const NAME = "vitest-plugin-authorize";
const entry = testPlugin(
    {},
    {
        async routes(app) {
            app.get(
                "/api/example/who/:id",
                async (
                    request: FastifyRequest<{
                        Params: { id: string };
                        Querystring: { role: "read" | "write" | "admin" };
                    }>,
                    reply,
                ) => {
                    const answer = await entry.context!.authorize(
                        request,
                        request.params.id,
                        request.query.role,
                    );
                    return answer.ok ? answer : reply.code(answer.status).send(answer);
                },
            );
            app.get("/api/example/operator", async (request, reply) => {
                const answer = await entry.context!.authorizeOperator(request);
                return answer.ok ? answer : reply.code(answer.status).send(answer);
            });
        },
    },
);
const app = buildApp({ sendMail: async () => "sent", plugins: [entry] });
let mine = "";
let other = "";
let reader = "";
let admin = "";
let operator = "";

async function login(
    name: string,
    accountId: string,
    role: string,
    locale = "en",
    isOperator = false,
) {
    await prisma.user.create({
        data: {
            email: `${name}${DOMAIN}`,
            passwordHash: await hashPassword("a-long-enough-password"),
            locale,
            isOperator,
            emailConfirmedAt: new Date(),
            memberships: { create: { accountId, role } },
        },
    });
    const response = await injectSignIn(app, {
        headers: { "content-type": "application/json" },
        payload: { email: `${name}${DOMAIN}`, password: "a-long-enough-password" },
    });
    return response.headers["set-cookie"] as string;
}

beforeAll(async () => {
    mine = (await prisma.account.create({ data: { name: `${NAME} mine` } })).id;
    other = (await prisma.account.create({ data: { name: `${NAME} other` } })).id;
    reader = await login("reader", mine, "read");
    admin = await login("admin", mine, "admin", "fr");
    operator = await login("operator", other, "admin", "en", true);
});
afterAll(async () => {
    await prisma.user.deleteMany({ where: { email: { endsWith: DOMAIN } } });
    await prisma.account.deleteMany({ where: { name: { startsWith: NAME } } });
    await app.close();
    await prisma.$disconnect();
});

const who = (cookie: string | undefined, id: string, role: string) =>
    app.inject({
        method: "GET",
        url: `/api/example/who/${id}?role=${role}`,
        headers: cookie ? { cookie } : {},
    });

describe("authorize", () => {
    it("is a 401 with no session", async () => {
        expect((await who(undefined, mine, "read")).statusCode).toBe(401);
    });

    it("is a 403 for a reader asking to act as an admin", async () => {
        expect((await who(reader, mine, "admin")).statusCode).toBe(403);
    });

    it("is a 404 for an account the login is not in", async () => {
        expect((await who(admin, other, "read")).statusCode).toBe(404);
    });

    it("names the account and the login, in the login's language", async () => {
        const response = await who(admin, mine, "admin");
        expect(response.statusCode).toBe(200);
        expect(response.json()).toMatchObject({
            ok: true,
            account: { id: mine, name: `${NAME} mine` },
            user: { email: `admin${DOMAIN}`, locale: "fr" },
        });
    });
});

describe("authorizeOperator", () => {
    it("is a 404 to anyone but an operator, and names the operator", async () => {
        expect(
            (
                await app.inject({
                    method: "GET",
                    url: "/api/example/operator",
                    headers: { cookie: admin },
                })
            ).statusCode,
        ).toBe(404);
        expect((await app.inject({ method: "GET", url: "/api/example/operator" })).statusCode).toBe(
            401,
        );
        const ok = await app.inject({
            method: "GET",
            url: "/api/example/operator",
            headers: { cookie: operator },
        });
        expect(ok.json()).toMatchObject({ ok: true, user: { email: `operator${DOMAIN}` } });
    });
});
