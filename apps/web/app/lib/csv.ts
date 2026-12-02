// The CSV every export writes. What a spreadsheet opens
// as written: UTF-8 with a byte-order mark, so accents survive; CRLF lines and
// RFC 4180 quoting; and no cell it would run as a formula. The API keeps a
// copy of csvCell and csvLine for the raw events (apps/api/src/export/csv.ts).

export type Cell = string | number | null;

const BOM = "﻿";
// A spreadsheet runs a cell starting with one of these as a formula. Values
// here come from visitors (a page path, a campaign name), so any of them can
// be hostile.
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

/** A whole file: comment lines, then the header, then the rows. */
export function csvDocument({
    comments,
    header,
    rows,
}: {
    comments: string[];
    header: string[];
    rows: Cell[][];
}): string {
    const lines = [
        // One cell each: a comment holds a project's name and the filters, which
        // come from the address, so a comma or a line break in one is quoted,
        // never the start of a cell a spreadsheet would run.
        ...comments.map((comment) => csvCell(`# ${comment}`)),
        csvLine(header),
        ...rows.map(csvLine),
    ];
    return `${BOM}${lines.join("\r\n")}\r\n`;
}

/** A name safe in a file name: lower case, plain letters and digits, dashes between. */
export function fileSlug(text: string): string {
    const slug = text
        .normalize("NFKD")
        .replace(/\p{M}/gu, "")
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "");
    return slug || "project";
}
