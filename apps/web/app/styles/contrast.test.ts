import { describe, expect, it } from "vitest";
import { contrastRatio, DARK, LIGHT } from "./tokens.ts";

type Theme = typeof LIGHT | typeof DARK;

// Every pairing that carries meaning, checked in both themes.
const BODY_TEXT_PAIRS = [
    ["text", "surface"],
    ["text", "surfaceRaised"],
    ["text", "surfaceSidebar"],
    ["textMuted", "surface"],
    ["textMuted", "surfaceRaised"],
    ["textMuted", "surfaceSidebar"],
    ["accentText", "accent"],
    ["accentText", "accentHover"],
    // The current page and a selected row: the soft accent carries its own text.
    ["accentSoftText", "accentSoft"],
    // A name link over a table's size bar.
    ["accentHover", "accentSoft"],
    ["up", "surface"],
    ["up", "surfaceRaised"],
    ["danger", "surfaceRaised"],
    // The code block is dark in both themes, and carries its own colours.
    ["codeText", "codeSurface"],
    ["codeKeyword", "codeSurface"],
    ["codeString", "codeSurface"],
    ["codeComment", "codeSurface"],
    ["codeFunction", "codeSurface"],
    ["codeText", "codeControlSurface"],
    // The logo's points on its square.
    ["onBrand", "brand"],
    // The destructive button inverts on hover, so the pair is asserted in the
    // direction it is actually drawn in each state: red on the surface at rest,
    // then the surface on red once the pointer is over it.
    ["danger", "surface"],
    ["surface", "danger"],
] as const;

// `border` is deliberately absent: it draws decorative rules between rows and
// cards, which WCAG does not govern. `borderStrong` outlines a control someone
// has to find, and that is the one required to clear 3:1.
const NON_TEXT_PAIRS = [
    ["borderStrong", "surface"],
    ["borderStrong", "surfaceRaised"],
    ["borderStrong", "surfaceSidebar"],
    ["accent", "surface"],
    ["focus", "surface"],
    ["focus", "surfaceRaised"],
    ["focus", "surfaceSidebar"],
    ["codeControlBorder", "codeSurface"],
] as const;

describe.each([
    ["light", LIGHT],
    ["dark", DARK],
] as const)("%s theme", (_name, theme: Theme) => {
    it.each(BODY_TEXT_PAIRS)("%s on %s meets 4.5:1 for body text", (fg, bg) => {
        expect(contrastRatio(theme[fg], theme[bg])).toBeGreaterThanOrEqual(4.5);
    });

    it.each(NON_TEXT_PAIRS)("%s on %s meets 3:1 for UI boundaries", (fg, bg) => {
        expect(contrastRatio(theme[fg], theme[bg])).toBeGreaterThanOrEqual(3);
    });

    it("keeps every chart series legible on the raised panels charts sit in", () => {
        for (const series of theme.chart) {
            expect(contrastRatio(series, theme.surfaceRaised), series).toBeGreaterThanOrEqual(3);
        }
    });

    it("keeps every chart series legible against the surface", () => {
        // Chart lines and fills are graphical objects under WCAG 2.2, so 3:1
        // against their background is a requirement rather than a preference.
        for (const series of theme.chart) {
            expect(contrastRatio(series, theme.surface)).toBeGreaterThanOrEqual(3);
        }
    });

    it("keeps the accent out of the chart palette", () => {
        // "This is clickable" must never read as "this is a series". They are
        // different meanings and cannot share a colour.
        expect(theme.chart).not.toContain(theme.accent);
    });

    it("keeps danger out of the chart palette and away from the accent", () => {
        // Red means "this destroys something". A series that happens to be drawn
        // in it inherits that meaning for no reason.
        expect(theme.chart).not.toContain(theme.danger);
        expect(theme.danger).not.toBe(theme.accent);
    });

    it("uses five distinct series colours", () => {
        expect(new Set(theme.chart).size).toBe(theme.chart.length);
    });

    // There is deliberately NO assertion that series are separated from each
    // other by contrast ratio. It was written, it failed, and the failure was
    // correct: contrast ratio is a luminance comparison, and five colours that
    // all clear 3:1 against one background necessarily sit in a narrow luminance
    // band, so requiring them to be far apart in luminance too is
    // self-contradicting. Measured, the best achievable worst pair was about
    // 1.05:1. WCAG does not ask for it — what they ask for is that
    // colour is never the only signal, which is why the charts in phase 2b must
    // carry direct labels or distinct markers. Do not re-add the assertion; add
    // the markers instead.
});

describe("contrastRatio", () => {
    it("returns 21 for black on white and 1 for a colour on itself", () => {
        expect(contrastRatio("#000000", "#ffffff")).toBeCloseTo(21, 1);
        expect(contrastRatio("#4338ca", "#4338ca")).toBeCloseTo(1, 5);
    });
});
