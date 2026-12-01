// The palette lives in TypeScript so the contrast requirements can be
// asserted in the test suite rather than eyeballed, and tokens.css
// mirrors these same values. A token which passes in light and fails
// in dark is a bug, and a chart-heavy product is exactly where
// that slips through unnoticed.
//
// Signal violet in light and Graphite in dark: the identity chosen for
// AnalyticsTrend in the 2026-09-30 design. Every value here is held to
// contrast.test.ts and palette.test.ts, and tokens-mirror.test.ts holds
// tokens.css to this file. Nothing outside tokens.css writes a colour.

export const LIGHT = {
    surface: "#ffffff",
    surfaceRaised: "#f8f6ff",
    surfaceSidebar: "#f8f6ff",
    // Two border tokens, not one. `border` draws decorative rules between rows
    // and cards, where WCAG asks for nothing; `borderStrong` draws the boundary
    // of a control someone has to find, which must clear 3:1. Collapsing them
    // forces a choice between heavy-looking tables and unfindable inputs.
    border: "#e7e2fb",
    borderStrong: "#918bac",
    text: "#1d1640",
    textMuted: "#6b6590",
    accent: "#6a4cff",
    accentHover: "#5a3ee6",
    accentText: "#ffffff",
    // The current page, a selected row, a focused menu item.
    accentSoft: "#efebff",
    accentSoftText: "#694afd",
    focus: "#6a4cff",
    // A rise, written as text beside a figure. A fall is drawn in textMuted: a
    // smaller number is not an error.
    up: "#008151",
    // Destructive actions only — never a chart series and never an accent.
    // Checked both ways round, because the button inverts on hover: the red
    // carries text on the surface, then the surface carries text on the red.
    danger: "#d92d20",
    warning: "#b54708",
    // The logo's square and its points.
    brand: "#6a4cff",
    onBrand: "#ffffff",
    // A code block is a dark panel in both themes, the way a terminal is, so its
    // colours are the same in both.
    codeSurface: "#17152b",
    codeText: "#e9e6ff",
    codeKeyword: "#c9bcff",
    codeString: "#86d9a8",
    codeComment: "#8e89ad",
    codeFunction: "#f0c987",
    codeControlSurface: "#221f3d",
    codeControlBorder: "#64618b",
    // Categorical: slot n always names the same kind of series in both themes —
    // blue, amber, crimson, lavender, green, in that order — so toggling the
    // theme never repaints a line as a different entity. Each value passes
    // palette.test.ts (lightness band, chroma floor, colour-blind and
    // normal-vision separation between neighbours). The lavender replaced an
    // indigo that sat too close to the violet accent: it is at least 16 apart
    // from the accent and from every other slot, in both themes.
    chart: ["#077a9c", "#b06504", "#9a204e", "#9680d2", "#376617"],
    // The map's sequential ramp: one violet in five steps, darker as visitors
    // rise, and a neutral for a shape with none. palette.test.ts checks that
    // each step reads as more than the last and that "none" reads as none.
    map: ["#ddd5ff", "#b4a2ff", "#8a6eff", "#5f3df0", "#3a1fa8"],
    mapNone: "#ecebf1",
} as const;

export const DARK = {
    surface: "#111214",
    surfaceRaised: "#1b1c20",
    surfaceSidebar: "#16171a",
    border: "#2a2c31",
    borderStrong: "#646771",
    text: "#eceef2",
    textMuted: "#9a9ea8",
    accent: "#9d86ff",
    accentHover: "#b3a1ff",
    accentText: "#111214",
    accentSoft: "#262245",
    accentSoftText: "#c9bcff",
    focus: "#9d86ff",
    up: "#4fd49a",
    danger: "#f87171",
    warning: "#fdb022",
    brand: "#9d86ff",
    onBrand: "#111214",
    codeSurface: "#17152b",
    codeText: "#e9e6ff",
    codeKeyword: "#c9bcff",
    codeString: "#86d9a8",
    codeComment: "#8e89ad",
    codeFunction: "#f0c987",
    codeControlSurface: "#221f3d",
    codeControlBorder: "#64618b",
    // The same five families as light, stepped for the dark surface.
    chart: ["#0594bc", "#c07009", "#c34970", "#725ca9", "#659649"],
    // Lighter as visitors rise, against the dark surface.
    map: ["#2f2963", "#463a96", "#6a52cf", "#9a82ff", "#cdbfff"],
    mapNone: "#25262b",
} as const;

function channel(value: number): number {
    const c = value / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
}

function relativeLuminance(hex: string): number {
    const r = Number.parseInt(hex.slice(1, 3), 16);
    const g = Number.parseInt(hex.slice(3, 5), 16);
    const b = Number.parseInt(hex.slice(5, 7), 16);
    return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
}

// WCAG 2.2's contrast formula, implemented here rather than pulled from a
// dependency: it is a dozen lines, it never changes, and the point is that the
// test suite asserts against our own reading of the requirement.
export function contrastRatio(a: string, b: string): number {
    const [lighter, darker] = [relativeLuminance(a), relativeLuminance(b)].sort((x, y) => y - x);
    return (lighter! + 0.05) / (darker! + 0.05);
}
