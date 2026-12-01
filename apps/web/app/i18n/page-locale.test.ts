import { afterEach, describe, expect, it, vi } from "vitest";
import { loader as rootLoader, shouldRevalidate } from "../root.tsx";
import { languageSource } from "./page-locale.ts";
import { pageLocale } from "./page-locale.server.ts";

// A page's language comes from one of two places:
// its address, for the public pages and the demo, or the signed-in login, for
// the dashboard, whose addresses carry no language.

describe("languageSource", () => {
    it("is the address for public pages, the demo, the docs, the operator's pages and files", () => {
        for (const path of [
            "/",
            "/fr/pricing",
            "/pricing",
            "/fr/projects/x/pages",
            "/demo",
            "/docs/",
            "/admin/accounts",
            "/sitemap.xml",
            "/projects/x/pages.csv",
            "/logout",
        ]) {
            expect(languageSource(path), path).toBe("url");
        }
    });

    it("is the login for the dashboard", () => {
        for (const path of ["/projects", "/projects/x/pages", "/account/members", "/accounts/new"])
            expect(languageSource(path), path).toBe("login");
    });
});

describe("pageLocale", () => {
    const request = (path: string, cookie?: string) =>
        new Request(`http://localhost${path}`, { headers: cookie ? { cookie } : {} });
    const answer = (body: unknown, status = 200) =>
        vi.fn(async () => new Response(JSON.stringify(body), { status }));
    afterEach(() => vi.unstubAllGlobals());

    it("takes a translated page's language from its address, asking nobody", async () => {
        const fetch = answer({ locale: "de" });
        vi.stubGlobal("fetch", fetch);
        expect(await pageLocale(request("/fr/pricing", "session=x"))).toEqual({
            locale: "fr",
            source: "url",
        });
        expect(await pageLocale(request("/pricing", "session=x"))).toEqual({
            locale: "en",
            source: "url",
        });
        expect(fetch).not.toHaveBeenCalled();
    });

    it("asks the API for a dashboard page's language", async () => {
        const fetch = answer({ locale: "de" });
        vi.stubGlobal("fetch", fetch);
        expect(await pageLocale(request("/projects/x", "session=x"))).toEqual({
            locale: "de",
            source: "login",
        });
        expect(String((fetch.mock.calls[0] as unknown[])[0])).toMatch(/\/api\/me\/locale$/);
    });

    it("does not ask without a cookie: nobody is signed in", async () => {
        const fetch = answer({ locale: "de" });
        vi.stubGlobal("fetch", fetch);
        expect(await pageLocale(request("/account"))).toEqual({ locale: "en", source: "login" });
        expect(fetch).not.toHaveBeenCalled();
    });

    // Signed out, a project screen that opens is the demo's, which nobody's
    // login speaks for: its address is its language, as /fr/projects/x's is, so
    // its switcher moves it and the landing script can follow a stored choice.
    it("takes a signed-out demo screen's language from its address", async () => {
        const fetch = answer({ error: "Not signed in" }, 401);
        vi.stubGlobal("fetch", fetch);
        expect(await pageLocale(request("/projects/demo-web"))).toEqual({
            locale: "en",
            source: "url",
        });
        expect(await pageLocale(request("/projects/demo-web/pages", "at_trust=x"))).toEqual({
            locale: "en",
            source: "url",
        });
        expect(fetch).toHaveBeenCalledTimes(1);
    });

    it("keeps a signed-in project screen on the login's language", async () => {
        vi.stubGlobal("fetch", answer({ locale: "en" }));
        expect(await pageLocale(request("/projects/demo-web", "session=x"))).toEqual({
            locale: "en",
            source: "login",
        });
    });

    // Only a 401 says nobody is signed in. An API that cannot answer says
    // nothing about who is, so a real project is not taken for the demo.
    it("keeps the login's when the API cannot say who is signed in", async () => {
        vi.stubGlobal(
            "fetch",
            vi.fn(async () => Promise.reject(new Error("down"))),
        );
        expect(await pageLocale(request("/projects/x", "session=x"))).toEqual({
            locale: "en",
            source: "login",
        });
        vi.stubGlobal("fetch", answer({ error: "Busy" }, 503));
        expect(await pageLocale(request("/projects/x", "session=x"))).toEqual({
            locale: "en",
            source: "login",
        });
    });

    // A lookup that fails must not take the page with it: English is a page
    // a person can still use.
    it("falls back to English when the answer is not a language it can use", async () => {
        for (const fetch of [
            answer({ error: "Not signed in" }, 401),
            answer({ locale: "xx" }),
            vi.fn(async () => Promise.reject(new Error("down"))),
        ]) {
            vi.stubGlobal("fetch", fetch);
            expect(await pageLocale(request("/account", "session=x"))).toEqual({
                locale: "en",
                source: "login",
            });
        }
    });
});

describe("the root's shouldRevalidate", () => {
    const args = (from: string, to: string, defaultShouldRevalidate = false) =>
        ({
            currentUrl: new URL(`http://x${from}`),
            nextUrl: new URL(`http://x${to}`),
            defaultShouldRevalidate,
        }) as Parameters<typeof shouldRevalidate>[0];

    it("reloads the language when a link crosses from the login's pages to the address's", () => {
        expect(shouldRevalidate(args("/projects/x", "/docs/"))).toBe(true);
        expect(shouldRevalidate(args("/fr/projects/x", "/projects/x"))).toBe(true);
        expect(shouldRevalidate(args("/account", "/admin"))).toBe(true);
    });

    it("keeps it between two pages of the same kind", () => {
        expect(shouldRevalidate(args("/projects/x", "/projects/x/pages"))).toBe(false);
        expect(shouldRevalidate(args("/pricing", "/terms"))).toBe(false);
    });
});

// A revalidation asks for a page's data at its address plus ".data" ("/_root.data"
// for "/"), and the root decides language and words from that address: it must
// read it as the page's own, or a language switch on /projects reloads the page
// without the words it needs.
describe("a page's data request", () => {
    const request = (path: string, cookie?: string) =>
        new Request(`http://localhost${path}`, { headers: cookie ? { cookie } : {} });
    afterEach(() => vi.unstubAllGlobals());

    it("is in the page's language", async () => {
        vi.stubGlobal(
            "fetch",
            vi.fn(async () => new Response(JSON.stringify({ locale: "de" }))),
        );
        expect(await pageLocale(request("/fr/pricing.data", "session=x"))).toEqual({
            locale: "fr",
            source: "url",
        });
        expect(await pageLocale(request("/_root.data", "session=x"))).toEqual({
            locale: "en",
            source: "url",
        });
        expect(await pageLocale(request("/projects.data", "session=x"))).toEqual({
            locale: "de",
            source: "login",
        });
    });

    it("gets the page's words from the root", async () => {
        vi.stubGlobal(
            "fetch",
            vi.fn(async () => new Response(JSON.stringify({ locale: "de" }))),
        );
        expect(
            Object.keys(
                (await rootLoader({ request: request("/projects.data", "session=x") })).messages,
            ),
        ).toContain("projects");
        expect(
            Object.keys(
                (await rootLoader({ request: request("/account.data", "session=x") })).messages,
            ),
        ).toContain("account");
        expect(
            Object.keys((await rootLoader({ request: request("/fr/pricing.data") })).messages),
        ).toEqual(["common"]);
    });
});
