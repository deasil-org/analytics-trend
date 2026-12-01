import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

// An address no page answers gets the docs' 404 page with a 404 status. Sent
// as a 200, a search engine records a "soft 404" and may index the junk
// address as a real page.
describe("the docs container's Caddyfile", () => {
    const caddy = readFileSync(new URL("./Caddyfile", import.meta.url), "utf8");

    it("does not fall through to the 404 page as if it were a page", () => {
        const tryFiles = caddy.split("\n").find((line) => line.trim().startsWith("try_files"));
        expect(tryFiles).toBeDefined();
        expect(tryFiles).not.toContain("404.html");
    });

    it("answers a missing page with the 404 page and a 404 status", () => {
        expect(caddy).toMatch(
            /handle_errors 404 \{[\s\S]*rewrite \* \/404\.html[\s\S]*file_server \{[\s\S]*status 404[\s\S]*\}[\s\S]*\}/,
        );
    });
});
