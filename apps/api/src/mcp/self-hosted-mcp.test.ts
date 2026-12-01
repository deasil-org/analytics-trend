import { afterEach, describe, expect, it } from "vitest";
import { buildApp } from "../app.ts";
import { docsOrigin, searchDocs } from "./search-docs.ts";

// MCP works on a self-hosted copy as on analyticstrend.com: every address it
// hands out is the copy's own, except the docs, which only analyticstrend.com
// serves.

const COPY = "https://analytics.example.org";

afterEach(() => {
    process.env.EDITION = "hosted";
    delete process.env.APP_URL;
});

describe("docsOrigin", () => {
    it("is the server's own address on analyticstrend.com", () => {
        expect(docsOrigin("https://analyticstrend.com", { EDITION: "hosted" })).toBe(
            "https://analyticstrend.com",
        );
    });

    it("is analyticstrend.com on a self-hosted copy, which serves no docs", () => {
        expect(docsOrigin(COPY, { EDITION: "" })).toBe("https://analyticstrend.com");
    });
});

describe("a self-hosted copy", () => {
    it("links search_docs results to the published docs", () => {
        process.env.EDITION = "";
        const results = searchDocs("install", "en", COPY);
        expect(results.length).toBeGreaterThan(0);
        for (const result of results)
            expect(result.link.startsWith("https://analyticstrend.com/docs/")).toBe(true);
    });

    it("names its own address in its OAuth metadata", async () => {
        process.env.EDITION = "";
        process.env.APP_URL = COPY;
        const app = buildApp({ sendMail: async () => "sent" });
        try {
            const server = (
                await app.inject({ method: "GET", url: "/.well-known/oauth-authorization-server" })
            ).json();
            for (const value of Object.values(server).filter(
                (each): each is string => typeof each === "string" && each.startsWith("http"),
            )) {
                expect(value.startsWith(COPY), value).toBe(true);
            }
            const resource = (
                await app.inject({
                    method: "GET",
                    url: "/.well-known/oauth-protected-resource/mcp",
                })
            ).json();
            expect(JSON.stringify(resource)).not.toContain("analyticstrend.com");
            expect(JSON.stringify(resource)).toContain(COPY);
        } finally {
            await app.close();
        }
    });
});
