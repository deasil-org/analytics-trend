import { existsSync, statSync } from "node:fs";
import path from "node:path";
import { isHosted } from "../edition.ts";
import type { BrandInfo, Palette } from "./site.ts";

export type { BrandInfo, Palette };

// A self-hosted copy's own logo and main colour, from BRAND_LOGO,
// BRAND_LOGO_DARK and BRAND_COLOUR. Unset, the copy looks like
// analyticstrend.com. A colour is used in a theme only when every pairing it
// makes there is as readable as the dashboard's own must be
// (apps/web/app/styles/contrast.test.ts); otherwise that theme keeps ours,
// and the log says why. A colour that makes buttons unreadable is worse than
// our colour.

// The surfaces the colour is drawn on, as apps/web/app/styles/tokens.ts sets
// them. Copied, because the API does not read the web app's files;
// apps/web/app/styles/tokens-mirror.test.ts fails if the two drift.
export const SURFACES = {
    light: { surface: "#ffffff", surfaceRaised: "#f8f6ff" },
    dark: { surface: "#111214", surfaceRaised: "#1b1c20" },
} as const;

type Theme = keyof typeof SURFACES;

// The two inks the dashboard writes on a coloured fill.
const LIGHT_INK = "#ffffff";
const DARK_INK = "#111214";

const HEX = /^#?([0-9a-f]{6})$/i;

function rgb(hex: string): [number, number, number] {
    const value = HEX.exec(hex)![1]!;
    return [0, 2, 4].map((at) => parseInt(value.slice(at, at + 2), 16)) as [number, number, number];
}

const toHex = (channels: number[]) =>
    `#${channels
        .map((each) =>
            Math.round(Math.min(255, Math.max(0, each)))
                .toString(16)
                .padStart(2, "0"),
        )
        .join("")}`;

function luminance(hex: string): number {
    const [r, g, b] = rgb(hex).map((channel) => {
        const value = channel / 255;
        return value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
}

// WCAG's contrast ratio, as tokens.ts computes it.
export function contrastRatio(a: string, b: string): number {
    const [lighter, darker] = [luminance(a), luminance(b)].sort((x, y) => y - x);
    return (lighter! + 0.05) / (darker! + 0.05);
}

function toHsl(hex: string): [number, number, number] {
    const [r, g, b] = rgb(hex).map((channel) => channel / 255) as [number, number, number];
    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    const l = (max + min) / 2;
    if (max === min) return [0, 0, l];
    const d = max - min;
    const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    const h =
        max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
    return [h / 6, s, l];
}

function fromHsl([h, s, l]: [number, number, number]): string {
    if (s === 0) return toHex([l * 255, l * 255, l * 255]);
    const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
    const p = 2 * l - q;
    const channel = (t: number) => {
        const u = t < 0 ? t + 1 : t > 1 ? t - 1 : t;
        if (u < 1 / 6) return p + (q - p) * 6 * u;
        if (u < 1 / 2) return q;
        if (u < 2 / 3) return p + (q - p) * (2 / 3 - u) * 6;
        return p;
    };
    return toHex([channel(h + 1 / 3) * 255, channel(h) * 255, channel(h - 1 / 3) * 255]);
}

// Lighter or darker by a share of full lightness: 0.12 is twelve points.
function shift(hex: string, by: number): string {
    const [h, s, l] = toHsl(hex);
    return fromHsl([h, s, Math.min(1, Math.max(0, l + by))]);
}

// The colour laid over a surface at this opacity.
function mix(hex: string, over: string, share: number): string {
    const top = rgb(hex);
    const bottom = rgb(over);
    return toHex(top.map((channel, index) => channel * share + bottom[index]! * (1 - share)));
}

const HOVER_SHIFT = 0.12;
const SOFT_SHARE = 0.14;
const SOFT_TEXT_STEP = 0.05;
const SOFT_TEXT_STEPS = 10;

/** The dashboard's accent roles made from one colour in one theme, or null when any pairing would be hard to read. */
export function brandPalette(hex: string, theme: Theme): Palette | null {
    if (!HEX.exec(hex)) return null;
    const accent = toHex(rgb(hex));
    const surface = SURFACES[theme].surface;
    // Away from the surface: darker on light, lighter on dark.
    const away = theme === "light" ? -1 : 1;
    const ink =
        contrastRatio(LIGHT_INK, accent) >= contrastRatio(DARK_INK, accent) ? LIGHT_INK : DARK_INK;
    const accentHover = shift(accent, HOVER_SHIFT * away);
    const accentSoft = mix(accent, surface, SOFT_SHARE);
    let accentSoftText = accent;
    for (
        let step = 0;
        step < SOFT_TEXT_STEPS && contrastRatio(accentSoftText, accentSoft) < 4.5;
        step++
    ) {
        accentSoftText = shift(accentSoftText, SOFT_TEXT_STEP * away);
    }
    const palette: Palette = {
        brand: accent,
        onBrand: ink,
        accent,
        accentHover,
        accentText: ink,
        accentSoft,
        accentSoftText,
    };
    const readable =
        contrastRatio(palette.onBrand, palette.brand) >= 4.5 &&
        contrastRatio(palette.accentText, palette.accent) >= 4.5 &&
        contrastRatio(palette.accentText, palette.accentHover) >= 4.5 &&
        contrastRatio(palette.accentSoftText, palette.accentSoft) >= 4.5 &&
        contrastRatio(palette.accentHover, palette.accentSoft) >= 4.5 &&
        contrastRatio(palette.accent, surface) >= 3;
    return readable ? palette : null;
}

export const LOGO_TYPES: Record<string, string> = {
    ".svg": "image/svg+xml",
    ".png": "image/png",
    ".webp": "image/webp",
};

/** A logo setting as a file this server may serve, or null. */
export function logoFile(value: string | undefined): { file: string; type: string } | null {
    const setting = value?.trim();
    if (!setting) return null;
    const type = LOGO_TYPES[path.extname(setting).toLowerCase()];
    if (!type || !existsSync(setting) || !statSync(setting).isFile()) return null;
    return { file: setting, type };
}

function logoOf(
    name: string,
    value: string | undefined,
    route: string,
    warn: (message: string) => void,
): string | null {
    const setting = value?.trim();
    if (!setting) return null;
    // Files only: the dashboard's Content Security Policy loads images from
    // itself, and a logo elsewhere would have every viewer's browser contact
    // a third party.
    if (/^[a-z]+:\/\//i.test(setting)) {
        warn(
            `${name} is an address. Put the file in ./brand and set ${name}=/brand/<file> instead. Using our logo meanwhile.`,
        );
        return null;
    }
    if (logoFile(setting)) return route;
    warn(
        `${name} is "${setting}", which is not an svg, png or webp file this server can read. Using our logo instead.`,
    );
    return null;
}

/** What the host set, checked; null on analyticstrend.com or when nothing is set. */
export function brandInfo(
    env: NodeJS.ProcessEnv,
    warn: (message: string) => void,
): BrandInfo | null {
    if (isHosted(env)) return null;
    const colour = env.BRAND_COLOUR?.trim();
    if (!colour && !env.BRAND_LOGO?.trim() && !env.BRAND_LOGO_DARK?.trim()) return null;

    let light: Palette | null = null;
    let dark: Palette | null = null;
    if (colour) {
        light = brandPalette(colour, "light");
        dark = brandPalette(colour, "dark");
        if (!HEX.exec(colour))
            warn(
                `BRAND_COLOUR is "${colour}", which is not a colour like #0a7d4f. Using our colours instead.`,
            );
        else if (!light || !dark) {
            const themes = [!light ? "light" : null, !dark ? "dark" : null]
                .filter(Boolean)
                .join(" and ");
            warn(
                `BRAND_COLOUR ${colour} is too hard to read in the ${themes} theme. Using our colours there instead.`,
            );
        }
    }
    return {
        logo: logoOf("BRAND_LOGO", env.BRAND_LOGO, "/api/brand/logo", warn),
        logoDark: logoOf("BRAND_LOGO_DARK", env.BRAND_LOGO_DARK, "/api/brand/logo-dark", warn),
        light,
        dark,
    };
}
