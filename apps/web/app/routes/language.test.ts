// @vitest-environment node
import { afterEach, describe, expect, it, vi } from "vitest";
import { action } from "./language.ts";

// Every switcher changes the signed-in login's language: the site's and, from release 3, the docs', through this one same-origin
// address. It does nothing for a visitor who is not signed in, and never sets
// a cookie, so the public pages still set none.

const post = (locale: string, headers: Record<string, string> = {}) =>
    new Request("https://analyticstrend.com/language", {
        method: "POST",
        headers: { host: "analyticstrend.com", "sec-fetch-site": "same-origin", ...headers },
        body: new URLSearchParams({ locale }),
    });

afterEach(() => vi.unstubAllGlobals());

describe("POST /language", () => {
    it("changes a signed-in login's language", async () => {
        const fetch = vi.fn(
            async () => new Response(JSON.stringify({ locale: "es" }), { status: 200 }),
        );
        vi.stubGlobal("fetch", fetch);
        const response = await action({ request: post("es", { cookie: "session=x" }) });
        expect(response.status).toBe(204);
        expect(response.headers.get("set-cookie")).toBeNull();
        const [url, init] = fetch.mock.calls[0] as unknown as [string, RequestInit];
        expect(url).toMatch(/\/api\/me\/locale$/);
        expect(init.method).toBe("PUT");
        expect(JSON.parse(String(init.body))).toEqual({ locale: "es" });
        expect(new Headers(init.headers).get("cookie")).toBe("session=x");
    });

    it("asks nobody when nobody is signed in", async () => {
        const fetch = vi.fn();
        vi.stubGlobal("fetch", fetch);
        expect((await action({ request: post("de") })).status).toBe(204);
        expect(fetch).not.toHaveBeenCalled();
    });

    it("answers 204 even when the API refuses: the switch itself already happened", async () => {
        vi.stubGlobal(
            "fetch",
            vi.fn(async () => new Response("{}", { status: 401 })),
        );
        expect((await action({ request: post("fr", { cookie: "session=x" }) })).status).toBe(204);
    });

    it("refuses another site's request, so a page elsewhere cannot change anyone's language", async () => {
        const fetch = vi.fn();
        vi.stubGlobal("fetch", fetch);
        expect(
            (
                await action({
                    request: post("fr", { cookie: "session=x", "sec-fetch-site": "cross-site" }),
                })
            ).status,
        ).toBe(403);
        // A browser too old to send Sec-Fetch-Site still sends Origin.
        const old = post("fr", { cookie: "session=x", origin: "https://evil.example" });
        old.headers.delete("sec-fetch-site");
        expect((await action({ request: old })).status).toBe(403);
        expect(fetch).not.toHaveBeenCalled();
    });

    it("accepts an old browser's request from the site itself", async () => {
        vi.stubGlobal(
            "fetch",
            vi.fn(async () => new Response("{}", { status: 200 })),
        );
        const old = post("fr", { cookie: "session=x", origin: "https://analyticstrend.com" });
        old.headers.delete("sec-fetch-site");
        expect((await action({ request: old })).status).toBe(204);
    });

    it("refuses what is not one of the five", async () => {
        const fetch = vi.fn();
        vi.stubGlobal("fetch", fetch);
        expect((await action({ request: post("it", { cookie: "session=x" }) })).status).toBe(400);
        expect(fetch).not.toHaveBeenCalled();
    });
});
