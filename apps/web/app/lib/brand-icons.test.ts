import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

// Search engines show a site's icon beside its results. Bing asks for
// /favicon.ico first and does not use SVG; Google wants a multiple of 48px.
// So there is a real favicon.ico, and the head names it and a 192px icon.
const PUBLIC = join(import.meta.dirname, "..", "..", "public");

// The sizes inside an ICO file, from its directory (0 in a size byte is 256).
function icoSizes(file: Buffer): number[] {
    expect(file.readUInt16LE(0)).toBe(0);
    expect(file.readUInt16LE(2)).toBe(1);
    return Array.from({ length: file.readUInt16LE(4) }, (_, index) => file[6 + index * 16] || 256);
}

describe("the site's icons", () => {
    it("include a favicon.ico holding 16, 32 and 48 pixel images", () => {
        const ico = join(PUBLIC, "favicon.ico");
        expect(existsSync(ico)).toBe(true);
        expect(icoSizes(readFileSync(ico))).toEqual([16, 32, 48]);
    });

    // "shortcut icon" for the ICO, as the guides that got Bing to show an icon write
    // it (Bing publishes no rules), and the three sizes the file really holds.
    it("are all named in the head: the ICO, the SVG, a 192px PNG and the touch icon", () => {
        const root = readFileSync(join(import.meta.dirname, "..", "root.tsx"), "utf8");
        expect(root).toContain(
            '<link rel="shortcut icon" href="/favicon.ico" sizes="16x16 32x32 48x48" />',
        );
        expect(root).toContain(
            '<link rel="icon" href="/icon-192.png" sizes="192x192" type="image/png" />',
        );
        expect(root).toContain('href="/favicon.svg"');
        expect(root).toContain('href="/apple-touch-icon.png"');
    });
});

// A sharing image per language, named by seo.ts's
// ogImage, with the headline in that language.
describe("the sharing images", () => {
    const size = (png: Buffer) => [png.readUInt32BE(16), png.readUInt32BE(20)];
    const english = readFileSync(join(import.meta.dirname, "..", "..", "public", "og.png"));

    it.each(["fr", "es", "pt", "de"])(
        "has one in %s, the same size as the English and not the English",
        (locale) => {
            const file = join(import.meta.dirname, "..", "..", "public", `og.${locale}.png`);
            expect(
                existsSync(file),
                `public/og.${locale}.png: run pnpm --filter web brand-images`,
            ).toBe(true);
            const png = readFileSync(file);
            expect(size(png)).toEqual([1200, 630]);
            expect(png.equals(english)).toBe(false);
        },
    );
});
