import { describe, expect, it } from "vitest";
import { DARK, LIGHT } from "./tokens.ts";

// The chart palette is categorical: each colour names one series, and the
// Sources chart puts five of them side by side. Contrast alone (asserted in
// contrast.test.ts) says nothing about whether two series can be told apart,
// so the checks that do are asserted here rather than eyeballed — a tweak to
// one hex code that merges two lines for a colour-blind reader should fail
// the build, not ship.
//
// Distances are Euclidean in OKLab ×100. The colour-blind checks simulate
// protanopia and deuteranopia with Machado, Oliveira & Fernandes (2009) at
// severity 1.0, the model these thresholds are calibrated against. Adjacent
// slots only: series are assigned in order and never skip one.

const LIGHTNESS_BAND = { light: [0.43, 0.77], dark: [0.48, 0.67] } as const;
const CHROMA_FLOOR = 0.1;
const CVD_TARGET = 8;
const NORMAL_FLOOR = 15;

type Rgb = [number, number, number];

const MACHADO: Record<"protan" | "deutan", [Rgb, Rgb, Rgb]> = {
    protan: [
        [0.152286, 1.052583, -0.204868],
        [0.114503, 0.786281, 0.099216],
        [-0.003882, -0.048116, 1.051998],
    ],
    deutan: [
        [0.367322, 0.860646, -0.227968],
        [0.280085, 0.672501, 0.047413],
        [-0.01182, 0.04294, 0.968881],
    ],
};

function linear(hex: string): Rgb {
    const channel = (offset: number) => {
        const value = Number.parseInt(hex.slice(offset, offset + 2), 16) / 255;
        return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
    };
    return [channel(1), channel(3), channel(5)];
}

function oklab([r, g, b]: Rgb): Rgb {
    const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
    const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
    const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
    return [
        0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
        1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
        0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
    ];
}

function simulate(rgb: Rgb, kind: "protan" | "deutan"): Rgb {
    const clamp = (value: number) => Math.max(0, Math.min(1, value));
    const [r, g, b] = rgb;
    return MACHADO[kind].map((row) => clamp(row[0] * r + row[1] * g + row[2] * b)) as Rgb;
}

function distance(a: string, b: string, kind?: "protan" | "deutan"): number {
    const [x, y] = [a, b].map((hex) => oklab(kind ? simulate(linear(hex), kind) : linear(hex)));
    return 100 * Math.hypot(x![0] - y![0], x![1] - y![1], x![2] - y![2]);
}

describe.each([
    ["light", LIGHT],
    ["dark", DARK],
] as const)("%s chart palette", (mode, theme) => {
    const palette = theme.chart;
    const neighbours = palette.slice(1).map((colour, index) => [palette[index]!, colour] as const);

    it("keeps every series inside the mode's lightness band", () => {
        const [low, high] = LIGHTNESS_BAND[mode];
        for (const colour of palette) {
            const [lightness] = oklab(linear(colour));
            expect(lightness, colour).toBeGreaterThanOrEqual(low);
            expect(lightness, colour).toBeLessThanOrEqual(high);
        }
    });

    it("keeps every series saturated enough to read as a colour, not grey", () => {
        for (const colour of palette) {
            const [, a, b] = oklab(linear(colour));
            expect(Math.hypot(a, b), colour).toBeGreaterThanOrEqual(CHROMA_FLOOR);
        }
    });

    it("keeps neighbouring series apart for protan and deutan readers", () => {
        for (const [a, b] of neighbours) {
            for (const kind of ["protan", "deutan"] as const) {
                expect(distance(a, b, kind), `${a} vs ${b}, ${kind}`).toBeGreaterThanOrEqual(
                    CVD_TARGET,
                );
            }
        }
    });

    it("keeps neighbouring series easy to tell apart with full colour vision", () => {
        for (const [a, b] of neighbours) {
            expect(distance(a, b), `${a} vs ${b}`).toBeGreaterThanOrEqual(NORMAL_FLOOR);
        }
    });
});

// The map's sequential ramp: one hue whose five
// steps each read as more than the last, darker in light and lighter in dark,
// with a "none" that no band can be mistaken for.
describe.each([
    ["light", LIGHT, -1],
    ["dark", DARK, 1],
] as const)("%s map ramp", (mode, theme, direction) => {
    const lightness = (hex: string) => oklab(linear(hex))[0];

    it("steps evenly in one direction, each band clearly more than the last", () => {
        for (let i = 1; i < theme.map.length; i++) {
            const step = (lightness(theme.map[i]!) - lightness(theme.map[i - 1]!)) * direction;
            expect(step, `${mode} band ${i + 1}`).toBeGreaterThanOrEqual(0.08);
        }
    });

    it("keeps the first band apart from a shape with no visitors", () => {
        expect(distance(theme.map[0]!, theme.mapNone)).toBeGreaterThanOrEqual(5);
    });

    it("makes the strongest band stand out from the surface", () => {
        expect(distance(theme.map[4]!, theme.surface)).toBeGreaterThanOrEqual(45);
    });
});
