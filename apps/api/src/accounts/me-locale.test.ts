import { afterAll, afterEach, describe, expect, it } from "vitest";
import { buildApp } from "../app.ts";
import { prisma } from "../db.ts";
import { t } from "../i18n/locale.ts";
import { injectSetUp } from "../two-factor/test-sign-in.ts";

// One setting wins: the login's language. Signed in,
// the API answers in it whatever the page or the browser says, and the login
// changes it from any switcher.

const DOMAIN = "@me-locale.test";
const app = buildApp({ sendMail: async () => "sent" });

async function signUp(email: string, locale: string) {
    const before = process.env.SIGNUP;
    process.env.SIGNUP = "open";
    try {
        const response = await injectSetUp(app, {
            method: "POST",
            url: "/api/signup",
            payload: {
                email,
                accountName: "vitest-me-locale",
                password: "a-long-enough-password",
                locale,
            },
        });
        return response.headers["set-cookie"] as string;
    } finally {
        if (before === undefined) delete process.env.SIGNUP;
        else process.env.SIGNUP = before;
    }
}

afterEach(async () => {
    await prisma.user.deleteMany({ where: { email: { endsWith: DOMAIN } } });
    await prisma.account.deleteMany({ where: { name: "vitest-me-locale" } });
});
afterAll(async () => {
    await app.close();
    await prisma.$disconnect();
});

describe("the login's language", () => {
    it("decides a signed-in answer, whatever Accept-Language says", async () => {
        const cookie = await signUp(`fr${DOMAIN}`, "fr");
        const response = await app.inject({
            method: "PUT",
            url: "/api/me/product-news",
            headers: { cookie, "accept-language": "de" },
            payload: { on: "x" },
        });
        expect(response.statusCode).toBe(400);
        expect(response.json().error).toBe(t("fr", "sendOnBoolean"));
    });

    // A helper's refusal is a key, and its route says it in the login's language
    // with the values the sentence needs.
    it("says a helper's refusal in the login's language, with its values", async () => {
        const cookie = await signUp(`helpers${DOMAIN}`, "fr");
        const headers = { cookie, "accept-language": "en" };
        const unnamed = await app.inject({
            method: "POST",
            url: "/api/projects",
            headers,
            payload: { name: "", kind: "web" },
        });
        expect(unnamed.json().error).toBe(t("fr", "nameRequired", { max: 80 }));

        const project = (
            await app.inject({
                method: "POST",
                url: "/api/projects",
                headers,
                payload: { name: "Site", kind: "web" },
            })
        ).json();
        const report = await app.inject({
            method: "GET",
            url: `/api/projects/${project.id}/overview?range=14`,
            headers,
        });
        expect(report.statusCode).toBe(400);
        expect(report.json().error).toBe(t("fr", "rangeChoice"));
        expect(report.json().error).not.toBe(t("en", "rangeChoice"));

        const missing = await app.inject({
            method: "GET",
            url: "/api/projects/no-such-project/overview",
            headers,
        });
        expect(missing.json().error).toBe(t("fr", "noSuchProject"));
    });

    it("leaves Accept-Language to decide when nobody is signed in", async () => {
        const response = await app.inject({
            method: "GET",
            url: "/api/me",
            headers: { "accept-language": "de" },
        });
        expect(response.statusCode).toBe(401);
        expect(response.json().error).toBe(t("de", "notSignedIn"));
    });

    it("is in /api/me and /api/me/locale", async () => {
        const cookie = await signUp(`pt${DOMAIN}`, "pt");
        expect(
            (await app.inject({ method: "GET", url: "/api/me", headers: { cookie } })).json()
                .locale,
        ).toBe("pt");
        expect(
            (
                await app.inject({ method: "GET", url: "/api/me/locale", headers: { cookie } })
            ).json(),
        ).toEqual({ locale: "pt" });
    });

    it("is changed by the login, and the next answer is in the new one", async () => {
        const cookie = await signUp(`change${DOMAIN}`, "en");
        const put = await app.inject({
            method: "PUT",
            url: "/api/me/locale",
            headers: { cookie },
            payload: { locale: "de" },
        });
        expect(put.json()).toEqual({ locale: "de" });
        expect(
            (
                await app.inject({ method: "GET", url: "/api/me/locale", headers: { cookie } })
            ).json(),
        ).toEqual({ locale: "de" });
        const after = await app.inject({
            method: "PUT",
            url: "/api/me/product-news",
            headers: { cookie },
            payload: { on: 1 },
        });
        expect(after.json().error).toBe(t("de", "sendOnBoolean"));
    });

    it("refuses anything that is not one of the five", async () => {
        const cookie = await signUp(`bad${DOMAIN}`, "es");
        for (const locale of ["it", "", 3, null]) {
            const response = await app.inject({
                method: "PUT",
                url: "/api/me/locale",
                headers: { cookie },
                payload: { locale },
            });
            expect(response.statusCode, String(locale)).toBe(400);
            expect(response.json().error).toBe(t("es", "notALanguage"));
        }
        expect(
            (await prisma.user.findUniqueOrThrow({ where: { email: `bad${DOMAIN}` } })).locale,
        ).toBe("es");
    });

    it("reads as English when what is stored is not a language", async () => {
        const cookie = await signUp(`odd${DOMAIN}`, "fr");
        await prisma.user.update({ where: { email: `odd${DOMAIN}` }, data: { locale: "xx" } });
        expect(
            (
                await app.inject({ method: "GET", url: "/api/me/locale", headers: { cookie } })
            ).json(),
        ).toEqual({ locale: "en" });
    });
});
