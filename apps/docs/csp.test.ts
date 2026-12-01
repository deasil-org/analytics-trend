import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { DOCS_POLICY, withScriptHashes } from "./.vitepress/csp.ts";

// The docs are a static site, so they cannot carry a per-request nonce. Caddy
// sends a policy that keeps everything to the site itself, and each page adds
// a meta policy naming the hashes of its own inline scripts; a browser enforces
// both, so only those scripts run.
const DIR = path.dirname(fileURLToPath(import.meta.url));
const sha = (text: string) => `'sha256-${createHash("sha256").update(text).digest("base64")}'`;

describe("withScriptHashes", () => {
    const page = `<html><head><meta charset="utf-8"><script id="a">one()</script><script src="/docs/x.js"></script></head><body><script>two()</script></body></html>`;

    it("allows exactly this page's inline scripts, by hash, before the first of them", () => {
        const out = withScriptHashes(page);
        const meta =
            /<meta http-equiv="Content-Security-Policy" content="([^"]+)">/.exec(out)?.[1] ?? "";
        expect(meta).toBe(`script-src 'self' ${sha("one()")} ${sha("two()")}`);
        expect(out.indexOf("Content-Security-Policy")).toBeLessThan(out.indexOf("<script"));
    });

    it("leaves a page with no inline script to the header alone", () => {
        const out = withScriptHashes(
            `<html><head><meta charset="utf-8"></head><body></body></html>`,
        );
        expect(out).toContain(`content="script-src 'self'"`);
    });
});

describe("the docs site", () => {
    it("loads no font from a font host", () => {
        const config = readFileSync(path.join(DIR, ".vitepress", "config.ts"), "utf8");
        expect(config).not.toMatch(/fonts\.googleapis\.com|fonts\.gstatic\.com/);
    });

    it("sends the policy from Caddy, with frames refused and no other site named", () => {
        const caddy = readFileSync(path.join(DIR, "Caddyfile"), "utf8");
        expect(caddy).toContain(`Content-Security-Policy "${DOCS_POLICY}"`);
        expect(DOCS_POLICY).toContain("frame-ancestors 'none'");
        expect(DOCS_POLICY).not.toMatch(/https?:|\*/);
    });
});
