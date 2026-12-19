import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { DARK, LIGHT } from "../../../web/app/styles/tokens.ts";

// The docs are the same product as the dashboard, so their colours are the
// dashboard's: each VitePress variable is named here with the app token it
// must equal. Without this the docs kept a retired teal for a release after
// the app moved to Signal violet.

const css = readFileSync(join(import.meta.dirname, "tokens.css"), "utf8");

function block(selector: string): Record<string, string> {
    const body =
        new RegExp(`(?:^|\\n)${selector.replace(".", "\\.")} \\{([^}]*)\\}`).exec(css)?.[1] ?? "";
    return Object.fromEntries(
        [...body.matchAll(/--([a-z0-9-]+):\s*([^;]+);/g)].map(([, name, value]) => [
            name!,
            value!.trim().toLowerCase(),
        ]),
    );
}

type Theme = typeof LIGHT | typeof DARK;
const ROLES = (theme: Theme): Record<string, string> => ({
    "vp-c-brand-1": theme.accent,
    "vp-c-brand-2": theme.accentHover,
    "vp-c-brand-3": theme.accent,
    "vp-c-brand-soft": theme.accentSoft,
    "vp-c-bg": theme.surface,
    "vp-c-bg-alt": theme.surfaceRaised,
    "vp-c-bg-soft": theme.surfaceRaised,
    "vp-c-text-1": theme.text,
    "vp-c-text-2": theme.textMuted,
    "vp-c-divider": theme.border,
    "vp-button-brand-bg": theme.accent,
    "vp-button-brand-hover-bg": theme.accentHover,
    "vp-button-brand-active-bg": theme.accentHover,
    "vp-button-brand-border": theme.accent,
    "vp-button-brand-text": theme.accentText,
    "vp-c-tip-1": theme.accent,
    "vp-c-tip-soft": theme.accentSoft,
    "vp-c-danger-1": theme.danger,
    "vp-c-bg-elv": theme.surface,
    "vp-sidebar-bg-color": theme.surface,
    // Inline code is a chip, as the dashboard's identifiers are.
    "vp-code-color": theme.accentSoftText,
    "vp-code-bg": theme.accentSoft,
    // A code block is a dark panel in both themes, as the dashboard's are:
    // the same values in light and dark.
    "vp-code-block-bg": theme.codeSurface,
    "vp-code-block-color": theme.codeText,
    "vp-code-lang-color": theme.codeComment,
    "vp-code-copy-code-bg": theme.codeControlSurface,
    "vp-code-copy-code-hover-bg": theme.codeControlSurface,
    "vp-code-copy-code-border-color": theme.codeControlBorder,
    "vp-code-copy-code-hover-border-color": theme.codeControlBorder,
    "vp-code-copy-code-active-text": theme.codeText,
    // The docs' own names for the dashboard tokens VitePress has no variable
    // for, used by the theme's components and overrides.
    "at-border-strong": theme.borderStrong,
    "at-surface-sidebar": theme.surfaceSidebar,
    "at-accent-soft-text": theme.accentSoftText,
    "at-accent-text": theme.accentText,
    "at-danger": theme.danger,
});

function luminance(hex: string): number {
    const channel = (offset: number) => {
        const value = Number.parseInt(hex.slice(offset, offset + 2), 16) / 255;
        return value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
    };
    return 0.2126 * channel(1) + 0.7152 * channel(3) + 0.0722 * channel(5);
}

function contrast(a: string, b: string): number {
    const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x);
    return (light! + 0.05) / (dark! + 0.05);
}

describe.each([
    ["light", ":root", LIGHT],
    ["dark", ".dark", DARK],
] as const)("the docs' %s colours", (_mode, selector, theme) => {
    it("are the dashboard's, role for role", () => {
        const docs = block(selector);
        for (const [name, value] of Object.entries(ROLES(theme)))
            expect(docs[name], name).toBe(value.toLowerCase());
    });

    it("keep links and secondary text readable on the page", () => {
        expect(contrast(theme.accent, theme.surface)).toBeGreaterThanOrEqual(4.5);
        expect(contrast(theme.textMuted, theme.surface)).toBeGreaterThanOrEqual(4.5);
        expect(contrast(theme.accentText, theme.accent)).toBeGreaterThanOrEqual(4.5);
    });
});

describe("the docs' type and brand", () => {
    it("set text in the dashboard's typeface, and code in its monospace", () => {
        const root = block(":root");
        expect(root["vp-font-family-base"]).toMatch(/^"plus jakarta sans"/);
        expect(root["vp-font-family-mono"]).toMatch(/^"ibm plex mono"/);
    });

    it("bundle that typeface rather than fetch it", () => {
        const theme = readFileSync(join(import.meta.dirname, "index.ts"), "utf8");
        expect(theme).toMatch(/@fontsource\/plus-jakarta-sans\/400\.css/);
        expect(theme).not.toMatch(/archivo/i);
    });

    it("name the ICO as the dashboard does, with the three sizes it holds", () => {
        const config = readFileSync(join(import.meta.dirname, "..", "config.ts"), "utf8");
        expect(config).toContain(
            '{ rel: "shortcut icon", href: "/docs/favicon.ico", sizes: "16x16 32x32 48x48" }',
        );
    });

    it("use the dashboard's own icons and sharing image", () => {
        const docs = join(import.meta.dirname, "..", "..", "public");
        const web = join(import.meta.dirname, "..", "..", "..", "web", "public");
        for (const file of [
            "favicon.ico",
            "favicon.svg",
            "favicon.png",
            "apple-touch-icon.png",
            "og.png",
        ]) {
            expect(readFileSync(join(docs, file)).equals(readFileSync(join(web, file))), file).toBe(
                true,
            );
        }
    });

    it("show the logo beside the name in the header", () => {
        const config = readFileSync(join(import.meta.dirname, "..", "config.ts"), "utf8");
        expect(config).toMatch(/logo:\s*\{\s*src:\s*"\/favicon\.svg"/);
    });
});
