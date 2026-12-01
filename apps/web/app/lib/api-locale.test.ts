import { afterEach, describe, expect, it, vi } from "vitest";
import { apiFetch } from "./api.ts";

// The API answers the errors a person reads in the page's language,
// so every call carries it.
describe("apiFetch", () => {
    afterEach(() => vi.unstubAllGlobals());

    const sent = async (url: string, headers: Record<string, string> = {}) => {
        const fetch = vi.fn(async () => new Response("{}"));
        vi.stubGlobal("fetch", fetch);
        await apiFetch("/api/login", { method: "POST" }, new Request(url, { headers }));
        return new Headers(
            (fetch.mock.calls[0] as unknown as [string, RequestInit])[1].headers,
        ).get("accept-language");
    };

    it("passes on the page's language", async () => {
        expect(await sent("https://analyticstrend.com/fr/login")).toBe("fr");
        expect(await sent("https://analyticstrend.com/de/login/code")).toBe("de");
    });

    // The page's address decides, not the browser's own list: a French browser
    // on the English page reads English.
    it("passes on English for an English page, whatever the browser asks for", async () => {
        expect(await sent("https://analyticstrend.com/login", { "accept-language": "fr-FR" })).toBe(
            "en",
        );
    });
});
