import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { DARK, LIGHT } from "./tokens.ts";

// tokens.css says it mirrors tokens.ts, and every colour test asserts against
// tokens.ts — so without this, a value changed in one file and not the other
// passes every test while the page draws something else. The dark palette is
// written twice in the CSS (the explicit dark theme, and the system preference
// when no theme is chosen), which is exactly where one copy gets missed.

const css = readFileSync(join(import.meta.dirname, "tokens.css"), "utf8");

// Every block that sets --surface, as the colour roles it sets, in camel case,
// with --chart-1 … --chart-5 gathered into `chart` and --map-1 … --map-5 into `map`.
function themeBlocks(): Record<string, unknown>[] {
    return css
        .split("}")
        .filter((block) => /--surface:/.test(block))
        .map((block) => {
            const theme: Record<string, string> = {};
            const chart: string[] = [];
            const map: string[] = [];
            for (const [, name, value] of block.matchAll(
                /--([a-z0-9-]+):\s*(#[0-9a-fA-F]{6})\s*;/g,
            )) {
                const chartSlot = /^chart-(\d)$/.exec(name!);
                const mapSlot = /^map-(\d)$/.exec(name!);
                if (chartSlot) chart[Number(chartSlot[1]) - 1] = value!.toLowerCase();
                else if (mapSlot) map[Number(mapSlot[1]) - 1] = value!.toLowerCase();
                else
                    theme[name!.replace(/-([a-z])/g, (_, letter: string) => letter.toUpperCase())] =
                        value!.toLowerCase();
            }
            return { ...theme, chart, map };
        });
}

// The selectors each of those blocks is written for, one entry per selector in
// its list, with comments and whitespace removed.
function themeSelectors(): string[][] {
    return css
        .replace(/\/\*[\s\S]*?\*\//g, "")
        .split("}")
        .filter((block) => /--surface:/.test(block))
        .map((block) =>
            block
                .slice(0, block.lastIndexOf("{"))
                .replace(/^[\s\S]*\{/, "")
                .split(",")
                .map((selector) => selector.trim())
                .filter(Boolean),
        );
}

describe("tokens.css", () => {
    it("defines the theme once for light and twice for dark", () => {
        expect(themeBlocks()).toHaveLength(3);
    });

    it("mirrors every light colour from tokens.ts", () => {
        expect(themeBlocks()[0]).toEqual({
            ...LIGHT,
            chart: [...LIGHT.chart],
            map: [...LIGHT.map],
        });
    });

    it("mirrors every dark colour in both of its dark blocks", () => {
        const [, explicit, system] = themeBlocks();
        expect(explicit).toEqual({ ...DARK, chart: [...DARK.chart], map: [...DARK.map] });
        expect(system).toEqual({ ...DARK, chart: [...DARK.chart], map: [...DARK.map] });
    });

    // The theme applies on any element that carries data-theme, not only the
    // root, so Storybook can draw a story in light and dark side by side.
    // The app
    // itself only ever sets the attribute on <html>, or removes it to follow
    // the system, and both behave exactly as before.
    it("draws light on the root and on any element marked with a theme", () => {
        expect(themeSelectors()[0]).toEqual([":root", "[data-theme]"]);
    });

    it("draws dark on any element marked dark", () => {
        expect(themeSelectors()[1]).toEqual(['[data-theme="dark"]']);
    });

    it("follows a dark system preference only at the root, and only when light was not chosen", () => {
        expect(css).toMatch(
            /@media \(prefers-color-scheme: dark\)\s*\{\s*:root:not\(\[data-theme="light"\]\)\s*\{/,
        );
        expect(themeSelectors()[2]).toEqual([':root:not([data-theme="light"])']);
    });

    it("resolves the tokens written as var() on every themed element, so a nested theme gets its own", () => {
        // A custom property written as var(--text) is resolved where it is
        // declared and then inherited as a value: declared only at the root, a
        // dark panel inside a light page would outline its map in light's text.
        const block = css
            .replace(/\/\*[\s\S]*?\*\//g, "")
            .split("}")
            .find((each) => /--map-outline:/.test(each))!;
        expect(block.slice(0, block.indexOf("{"))).toMatch(/\[data-theme\]/);
        expect(block).toMatch(/--chart-other:\s*var\(--border-strong\)/);
    });
});

// The API checks a self-hosted copy's brand colour against these surfaces
// (apps/api/src/site/brand.ts), from a copy of its own.
describe("the API's copy of the surfaces", () => {
    it("matches tokens.ts", async () => {
        const { SURFACES } = await import("../../../api/src/site/brand.ts");
        expect(SURFACES.light).toEqual({
            surface: LIGHT.surface,
            surfaceRaised: LIGHT.surfaceRaised,
        });
        expect(SURFACES.dark).toEqual({ surface: DARK.surface, surfaceRaised: DARK.surfaceRaised });
    });
});
