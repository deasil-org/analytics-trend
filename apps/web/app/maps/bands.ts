import type { Locale } from "../i18n/locales.ts";
import { formatNumber } from "../lib/dashboard.ts";

// The map's five shades: bands of visitors read from the legend,
// computed from the range's own counts so a small site and a large one both
// use the whole ramp.

export type Band = { from: number; to: number | null; index: 1 | 2 | 3 | 4 | 5 };

// Readable bounds. Finer than 1-2-5 so the top quantile does not round past
// the largest count and lose the fifth band.
const LADDER = [1, 1.5, 2, 2.5, 3, 4, 5, 6, 8];

// Which of the five shades k bands use: spread out, so two bands are the
// lightest and darkest rather than the two lightest.
const SPREAD: Band["index"][][] = [[3], [1, 5], [1, 3, 5], [1, 2, 4, 5], [1, 2, 3, 4, 5]];

/** The smallest readable whole number at least `value`. */
export function niceCeil(value: number): number {
    if (value <= 1) return 1;
    for (let power = 10 ** Math.floor(Math.log10(value)); ; power *= 10) {
        for (const step of LADDER) {
            const candidate = step * power;
            if (Number.isInteger(candidate) && candidate >= value) return candidate;
        }
    }
}

function quantile(sorted: number[], p: number): number {
    const at = p * (sorted.length - 1);
    const low = Math.floor(at);
    return (
        sorted[low]! + (sorted[Math.min(low + 1, sorted.length - 1)]! - sorted[low]!) * (at - low)
    );
}

export function bandsFor(values: number[]): Band[] {
    const sorted = values.filter((value) => value > 0).sort((a, b) => a - b);
    if (sorted.length === 0) return [];
    const distinct = [...new Set(sorted)];
    const max = sorted[sorted.length - 1]!;
    if (distinct.length === 1) return [{ from: max, to: max, index: 3 }];

    // Up to five values: one band each, bounded by the value itself. Beyond
    // that: the quantiles between five equal shares.
    const candidates =
        distinct.length <= 5
            ? distinct.slice(0, -1).map(niceCeil)
            : [1, 2, 3, 4].map((i) => niceCeil(quantile(sorted, i / 5)));
    const bounds: number[] = [];
    for (const bound of candidates) {
        // Kept only while increasing, below the largest count, and with a count
        // inside: rounding can otherwise leave a band in the legend that no
        // country is in.
        const previous = bounds[bounds.length - 1] ?? 0;
        if (
            bound > previous &&
            bound < max &&
            sorted.some((value) => value > previous && value <= bound)
        )
            bounds.push(bound);
    }

    const spread = SPREAD[bounds.length]!;
    return [...bounds, null].map((to, i) => ({
        from: i === 0 ? 1 : bounds[i - 1]! + 1,
        to,
        index: spread[i]!,
    }));
}

/** The band a count falls in, or null for none. */
export function bandOf(bands: Band[], value: number): Band | null {
    if (value <= 0) return null;
    return bands.find((band) => band.to === null || value <= band.to) ?? null;
}

export function bandLabel(band: Band, locale: Locale): string {
    if (band.to === null) return `${formatNumber(band.from, locale)}+`;
    return band.from === band.to
        ? formatNumber(band.from, locale)
        : `${formatNumber(band.from, locale)}–${formatNumber(band.to, locale)}`;
}
