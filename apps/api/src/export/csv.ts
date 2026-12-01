// A copy of the web app's CSV writer (apps/web/app/lib/csv.ts), for the raw
// events the API streams. A copy rather than a
// shared package: the two apps share no runtime package, and this is a few
// lines, held to the same cases by csv.test.ts.

export type Cell = string | number | null;

export const BOM = "﻿";
// A spreadsheet runs a cell starting with one of these as a formula.
const FORMULA_START = /^[=+\-@\t\r]/;

export function csvCell(value: Cell): string {
    if (value === null) return "";
    // A number is ours, never a visitor's, so a negative one stays a number.
    if (typeof value === "number") return String(value);
    const text = FORMULA_START.test(value) ? `'${value}` : value;
    return /[",\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}

export function csvLine(cells: Cell[]): string {
    return cells.map(csvCell).join(",");
}

/** A name safe in a file name, as the web app makes it. */
export function fileSlug(text: string): string {
    const slug = text
        .normalize("NFKD")
        .replace(/\p{M}/gu, "")
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "");
    return slug || "project";
}
