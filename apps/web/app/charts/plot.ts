// The geometry both line charts share. The SVG
// is drawn in this fixed space and stretched to its box without keeping its
// proportions, so everything that must keep its shape — text and dots — is
// placed in HTML over it by percentage instead.
export const PLOT_WIDTH = 1000;
export const PLOT_HEIGHT = 240;

// Steps a person reads at a glance, within each power of ten.
const STEPS = [1, 1.2, 1.5, 2, 2.5, 3, 4, 5, 6, 8];

/** Zero and two round steps above it; the last is the top of the chart. */
export function niceTicks(max: number): [0, number, number] {
    if (!(max > 0)) return [0, 1, 2];
    const half = max / 2;
    for (let power = 0; ; power += 1) {
        for (const step of STEPS) {
            const value = step * 10 ** power;
            // Counts of people and events: a step below 10 is a whole number.
            if (value >= half && Number.isInteger(value)) return [0, value, value * 2];
        }
    }
}

/** 950, 1k, 1.2k, 15k, 2.5M: a gridline label's width stays small. */
export function compactNumber(value: number): string {
    const trim = (n: number) => String(Math.round(n * 10) / 10);
    if (value >= 1_000_000) return `${trim(value / 1_000_000)}M`;
    if (value >= 1000) return `${trim(value / 1000)}k`;
    return String(value);
}

/** The longest of a plot's value labels, which sizes their gutter on a phone (charts.css). */
export function longestLabel(labels: string[]): string {
    return labels.reduce((longest, label) => (label.length > longest.length ? label : longest), "");
}

const INSET = 1;

/** Where the point at `index` of `count` sits across the width, in percent. */
export function xPercent(index: number, count: number): number {
    if (count <= 1) return 50;
    return INSET + (index / (count - 1)) * (100 - 2 * INSET);
}

/** Where `value` sits down the height, in percent from the top, for a chart whose top is `top`. */
export function yPercent(value: number, top: number): number {
    return 100 - (value / top) * 100;
}
