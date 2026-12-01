import { describe, expect, it } from "vitest";
import { links } from "./root.tsx";

describe("root links", () => {
    // Asked for with the stylesheet rather than when the first text is laid out,
    // so on most connections they are there before the first paint and the page
    // never redraws in them. Anonymous, as the stylesheet's own request for a
    // font is, or the browser fetches each one twice.
    it("preload the interface face at each weight the pages use", () => {
        const preloads = links().filter((link) => link.rel === "preload");
        expect(preloads).toHaveLength(4);
        for (const [index, weight] of ["400", "500", "600", "700"].entries()) {
            expect(preloads[index]).toMatchObject({
                as: "font",
                type: "font/woff2",
                crossOrigin: "anonymous",
            });
            expect(preloads[index]?.href).toMatch(
                new RegExp(`plus-jakarta-sans-latin-${weight}-normal.*\\.woff2`),
            );
        }
    });
});

describe("the document's head", () => {
    // The demo's pass arrives in the address of a page (lib/demo-pass.ts). It
    // is taken out, and kept, before anything else reads the address: the
    // script that moves a visitor to their language, React Router, and our own
    // analytics, which records the address of every page viewed. Left out, the
    // pass would sit in the address bar and be copied with it.
    it("runs the demo's pass script before every other, and has its links given the pass", async () => {
        const { readFileSync } = await import("node:fs");
        const { join } = await import("node:path");
        const source = readFileSync(join(import.meta.dirname, "root.tsx"), "utf8");
        expect([...source.matchAll(/__html: (\w+_SCRIPT)/g)].map((match) => match[1])).toEqual([
            "DEMO_PASS_SCRIPT",
            "LANDING_SCRIPT",
            "THEME_SCRIPT",
        ]);
        expect(source).toMatch(/useEffect\(\(\) => installDemoPass\(\), \[\]\);/);
    });
});
