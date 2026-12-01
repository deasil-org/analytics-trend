import { afterAll, afterEach, describe, expect, it } from "vitest";
import { buildApp } from "../app.ts";
import { prisma } from "../db.ts";
import { injectSetUp } from "../two-factor/test-sign-in.ts";

// Consent to product news: unticked unless the
// person ticks it, recorded with when, and changeable later. Nothing sends to
// it yet.

const DOMAIN = "@consent.test";
const app = buildApp({ sendMail: async () => "sent" });

async function signUp(email: string, extra: object = {}) {
    const before = process.env.SIGNUP;
    process.env.SIGNUP = "open";
    try {
        const response = await injectSetUp(app, {
            method: "POST",
            url: "/api/signup",
            payload: {
                email,
                accountName: "vitest-consent",
                password: "a-long-enough-password",
                ...extra,
            },
        });
        return response.headers["set-cookie"] as string;
    } finally {
        if (before === undefined) delete process.env.SIGNUP;
        else process.env.SIGNUP = before;
    }
}

const consentOf = async (email: string) =>
    (await prisma.user.findUniqueOrThrow({ where: { email } })).marketingConsentAt;

afterEach(async () => {
    await prisma.user.deleteMany({ where: { email: { endsWith: DOMAIN } } });
    await prisma.account.deleteMany({ where: { name: "vitest-consent" } });
});
afterAll(async () => {
    await app.close();
    await prisma.$disconnect();
});

describe("consent to product news", () => {
    it("is not given unless the box is ticked", async () => {
        await signUp(`none${DOMAIN}`);
        expect(await consentOf(`none${DOMAIN}`)).toBeNull();
    });

    it("is recorded with when, when it is ticked, and /api/me says so", async () => {
        const cookie = await signUp(`yes${DOMAIN}`, { productNews: true });
        expect(await consentOf(`yes${DOMAIN}`)).not.toBeNull();
        const me = (
            await app.inject({ method: "GET", url: "/api/me", headers: { cookie } })
        ).json();
        expect(me.productNews).toBe(true);
    });

    it("can be turned off, clearing it, and on again with a new moment", async () => {
        const cookie = await signUp(`change${DOMAIN}`, { productNews: true });
        const first = await consentOf(`change${DOMAIN}`);
        const off = await app.inject({
            method: "PUT",
            url: "/api/me/product-news",
            headers: { cookie },
            payload: { on: false },
        });
        expect(off.json()).toEqual({ productNews: false });
        expect(await consentOf(`change${DOMAIN}`)).toBeNull();
        await app.inject({
            method: "PUT",
            url: "/api/me/product-news",
            headers: { cookie },
            payload: { on: true },
        });
        expect((await consentOf(`change${DOMAIN}`))!.getTime()).toBeGreaterThanOrEqual(
            first!.getTime(),
        );
    });

    it("refuses anything but true or false", async () => {
        const cookie = await signUp(`bad${DOMAIN}`);
        const response = await app.inject({
            method: "PUT",
            url: "/api/me/product-news",
            headers: { cookie },
            payload: { on: "yes" },
        });
        expect(response.statusCode).toBe(400);
    });
});
