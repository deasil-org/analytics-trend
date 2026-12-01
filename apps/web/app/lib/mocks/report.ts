import type { Breakdown } from "../../components/report.tsx";
import type { Filter, FilterDimension } from "../scope.ts";

const START = Date.UTC(2026, 8, 21);
const day = (offset: number) => new Date(START + offset * 86_400_000).toISOString().slice(0, 10);

/**
 * A breakdown as GET /api/projects/:id/breakdown answers it, from rows of
 * [value, visitors, previous]: the first five get a deterministic daily trend
 * over `days` days ending on 21 September 2026.
 */
export function mockBreakdown(
    dimension: FilterDimension,
    rows: [string, number, number | null][],
    options: {
        days?: number;
        unrecorded?: number;
        filters?: Filter[];
        regionsListed?: boolean;
    } = {},
): Breakdown {
    const days = options.days ?? 30;
    const recorded = rows.reduce((sum, [, visitors]) => sum + visitors, 0);
    return {
        scope: {
            from: day(-(days - 1)),
            to: day(0),
            previous: rows.some(([, , previous]) => previous === null)
                ? null
                : { from: day(-(2 * days - 1)), to: day(-days) },
            filters: options.filters ?? [],
        },
        dimension,
        // A third of each row's visitors new, so the column has something to show.
        rows: rows.map(([value, visitors, previous]) => ({
            value,
            visitors,
            newVisitors: Math.round(visitors / 3),
            previous,
        })),
        rest: { rows: 0, visitors: 0 },
        recorded,
        unrecorded: options.unrecorded ?? 0,
        series: {
            bucket: "day",
            lines: rows.slice(0, 5).map(([value, visitors]) => ({
                value,
                points: Array.from({ length: days }, (_, i) => ({
                    label: day(i - days + 1),
                    value: Math.round((visitors / days) * (i % 7 === 5 || i % 7 === 6 ? 0.6 : 1.1)),
                })),
            })),
        },
        ...(options.regionsListed === undefined ? {} : { regionsListed: options.regionsListed }),
    };
}

export const COUNTRIES = mockBreakdown("country", [
    ["US", 4812, 4296],
    ["CA", 2104, 2023],
    ["GB", 1388, 1431],
    ["DE", 1021, 937],
    ["BR", 806, 666],
    ["FR", 640, 646],
    ["IN", 512, 0],
]);

export const LANGUAGES = mockBreakdown(
    "language",
    [
        ["en", 8420, 7990],
        ["de", 940, 880],
        ["pt", 760, 640],
        ["fr", 690, 702],
        ["hi", 150, 0],
    ],
    { unrecorded: 31 },
);

export const REGIONS_OF_CANADA = mockBreakdown(
    "region",
    [
        ["Ontario", 902, 850],
        ["Québec", 511, 530],
        ["British Columbia", 388, 301],
        ["Alberta", 204, 199],
        ["Nova Scotia", 61, 70],
    ],
    { filters: [{ dimension: "country", value: "CA" }], regionsListed: true, unrecorded: 38 },
);

export const REGIONS_OF_SLOVENIA = mockBreakdown("region", [], {
    filters: [{ dimension: "country", value: "SI" }],
    regionsListed: false,
    unrecorded: 42,
});

export type MockVersions = {
    scope: Breakdown["scope"];
    newest: string | null;
    top: { value: string; users: number; share: number; firstSeen: string }[];
    adoption: {
        bucket: "day" | "week" | "month";
        lines: { value: string; points: { label: string; value: number | null }[] }[];
        other: { label: string; value: number | null }[] | null;
    };
    recorded: number;
    unrecorded: number;
};

/**
 * The versions report as GET /api/projects/:id/versions answers it: lines in
 * the order given (newest first, as the API orders them), each a constant
 * share over `days` days ending on 21 September 2026.
 */
export function mockVersions(
    lines: [value: string, share: number, users: number][],
    options: { days?: number; other?: number; unrecorded?: number; newest?: string | null } = {},
): MockVersions {
    const days = options.days ?? 30;
    const points = (value: number) =>
        Array.from({ length: days }, (_, i) => ({ label: day(i - days + 1), value }));
    const recorded = lines.reduce((sum, [, , users]) => sum + users, 0);
    return {
        scope: { from: day(-(days - 1)), to: day(0), previous: null, filters: [] },
        newest: options.newest === undefined ? (lines[0]?.[0] ?? null) : options.newest,
        top: [...lines]
            .sort((a, b) => b[2] - a[2])
            .map(([value, share, users]) => ({ value, users, share, firstSeen: "2026-08-01" })),
        adoption: {
            bucket: "day",
            lines: lines.map(([value, share]) => ({ value, points: points(share) })),
            other: options.other === undefined ? null : points(options.other),
        },
        recorded,
        unrecorded: options.unrecorded ?? 0,
    };
}

/**
 * A goal's figures per bucket for a breakdown's charted lines, as the API
 * answers with a goal chosen: each line a constant rate (10%, 15%, …) and
 * conversions (2, 3, …), so a chart drawn from them is easy to read back.
 */
export function mockGoalSeries(
    lines: { value: string; points: { label: string }[] }[],
    options: { other?: boolean; bucket?: "day" | "week" | "month" } = {},
) {
    const at = (points: { label: string }[], n: number) =>
        points.map((point) => ({ label: point.label, rate: 10 + n * 5, conversions: 2 + n }));
    const first = lines[0]?.points ?? [];
    return {
        bucket: options.bucket ?? ("day" as const),
        lines: lines.map((line, n) => ({ value: line.value, points: at(line.points, n) })),
        other: options.other ? at(first, 9) : null,
    };
}
