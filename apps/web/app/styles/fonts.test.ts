import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

// A font fetched from a font host hands every visitor's address to that host,
// on every page, including the signed-in dashboard. The fonts are bundled.
const APP = join(import.meta.dirname, "..");
const FONT_HOSTS = /fonts\.googleapis\.com|fonts\.gstatic\.com|use\.typekit\.net|fonts\.bunny\.net/;

function files(dir: string): string[] {
    return readdirSync(dir).flatMap((name) => {
        const path = join(dir, name);
        return statSync(path).isDirectory()
            ? files(path)
            : /\.(tsx?|css|html)$/.test(name)
              ? [path]
              : [];
    });
}

describe("fonts", () => {
    it("are never loaded from a font host", () => {
        const offenders = files(APP)
            .filter((path) => !path.endsWith("fonts.test.ts"))
            .filter((path) => FONT_HOSTS.test(readFileSync(path, "utf8")));
        expect(offenders).toEqual([]);
    });

    it("set the interface in Plus Jakarta Sans", () => {
        const tokens = readFileSync(join(APP, "styles", "tokens.css"), "utf8");
        expect(tokens).toMatch(/--font-ui:\s*"Plus Jakarta Sans"/);
    });

    // A first visit paints in a stand-in and redraws in our face once it has
    // loaded; the stand-ins are sized to ours so that the redraw moves nothing.
    it("fall back to local stand-ins sized to the bundled faces", () => {
        const tokens = readFileSync(join(APP, "styles", "tokens.css"), "utf8");
        expect(tokens).toMatch(/--font-ui:\s*"Plus Jakarta Sans",\s*"Plus Jakarta Sans Fallback",/);
        expect(tokens).toMatch(/--font-mono:\s*"IBM Plex Mono",\s*"IBM Plex Mono Fallback",/);
        const fallbacks = readFileSync(join(APP, "styles", "font-fallbacks.css"), "utf8");
        expect(fallbacks).not.toMatch(/url\(/);
        expect(readFileSync(join(APP, "root.tsx"), "utf8")).toContain(
            "./styles/font-fallbacks.css",
        );
    });

    // A ch is the width of the zero of whichever font is drawing, and a
    // stand-in's zero is a quarter narrower than ours, so a column measured in
    // ch widens as the page loads. Widths are given in em instead.
    it("measure no width in ch", () => {
        const offenders = files(APP)
            .filter((path) => path.endsWith(".css"))
            .filter((path) => /:[^;{}]*\b\d+(\.\d+)?ch\b/.test(readFileSync(path, "utf8")));
        expect(offenders).toEqual([]);
    });
});
