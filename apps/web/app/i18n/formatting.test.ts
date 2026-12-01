import { readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";

// Numbers, dates, country and language names and sorting follow the page's
// language: every Intl and toLocale* call is given the
// page's locale. A hard-coded "en-US", or no locale at all (which is the
// server's, not the reader's), writes a French reader's dates in English. A
// call whose result nobody reads says so with "// not shown to anyone".
//
// And the rule: dates and numbers are written by the platform's own
// Intl, English included. So no English region chosen by hand ("en-GB" for
// English), no month names of our own, and no percent sign put after a number
// by hand: French writes "12 %", which only Intl knows.

const app = join(import.meta.dirname, "..");
const EXCLUDED =
    /^(i18n\/|routes\/admin|components\/admin-|lib\/admin-)|\.csv\.ts$|\.test\.tsx?$|\.stories\.tsx$|^lib\/(english\.server|seo)\.ts$/;

const files = (dir: string): string[] =>
    readdirSync(dir, { withFileTypes: true }).flatMap((entry) =>
        entry.isDirectory()
            ? files(join(dir, entry.name))
            : /\.tsx?$/.test(entry.name)
              ? [join(dir, entry.name)]
              : [],
    );

const ENGLISH = String.raw`["'\x60]en(-US|-CA|-GB)?["'\x60]`;
const PATTERNS = [
    new RegExp(String.raw`(new Intl\.\w+|toLocale(Date|Time)?String)\(\s*${ENGLISH}`),
    new RegExp(String.raw`localeCompare\([^()]*,\s*${ENGLISH}`),
    /\.toLocale(Date|Time)?String\(\s*\)/,
    /new Intl\.\w+\(\s*(\)|undefined|\{)/,
    /\.localeCompare\(\s*[^,()]+\)/,
    /["'`]en-(US|CA|GB)["'`]/,
    /\[\s*"Jan",\s*"Feb"/,
    // A day written out in English in a string: "12 October 2026".
    /["'`][^"'`]*\b(\d{1,2} (January|February|March|April|May|June|July|August|September|October|November|December)|(January|February|March|April|May|June|July|August|September|October|November|December) \d{1,2})\b[^"'`]*["'`]/,
];
// A percent sign after a number, except in a style, where it is a length.
const PERCENT = /\$\{[^}]+\}%[`"]/;
const STYLE = /\b(top|left|right|bottom|width|height|inset)\s*:|style=/;

/** Files still to give the page's locale. Only ever shrinks. */
const UNLOCALIZED: string[] = [];

const hits = files(app)
    .map((file) => relative(app, file).replaceAll("\\", "/"))
    .filter((file) => !EXCLUDED.test(file))
    .flatMap((file) =>
        readFileSync(join(app, file), "utf8")
            .split("\n")
            .flatMap((line, index) =>
                // A comment formats nothing.
                !/^\s*(\/\/|\/?\*)/.test(line) &&
                (PATTERNS.some((pattern) => pattern.test(line)) ||
                    (PERCENT.test(line) && !STYLE.test(line))) &&
                !line.includes("// not shown to anyone")
                    ? [{ file, at: `${file}:${index + 1} ${line.trim()}` }]
                    : [],
            ),
    );

// What the catalogs say is checked too: a number a translator writes into a
// sentence is one Intl never formats.
const catalogLines = files(join(app, "i18n", "messages")).flatMap((file) =>
    readFileSync(file, "utf8")
        .split("\n")
        .map((line, index) => ({
            line,
            at: `${relative(app, file).replaceAll("\\", "/")}:${index + 1} ${line.trim()}`,
        })),
);

describe("formatting", () => {
    it("is given the page's locale, never English or none", () => {
        expect(hits.filter(({ file }) => !UNLOCALIZED.includes(file)).map(({ at }) => at)).toEqual(
            [],
        );
    });

    it("is listed as unlocalized only while it is", () => {
        expect(UNLOCALIZED.filter((file) => !hits.some((hit) => hit.file === file))).toEqual([]);
    });

    it("leaves a percentage's sign to Intl, never to a catalog", () => {
        expect(
            catalogLines.filter(({ line }) => /\{\w+\}\s?%/.test(line)).map(({ at }) => at),
        ).toEqual([]);
    });

    it("leaves prices and large numbers to Intl, never to a catalog", () => {
        const money = /(US\$|C\$|CA\$|\$US|\$CA|€)\s?\d|\d\s?(US\$|C\$|CA\$|\$US|\$CA|€)/;
        const grouped = /\d{1,3}([,.   ]\d{3})+(?!\d)/;
        expect(
            catalogLines
                .filter(({ line }) => money.test(line) || grouped.test(line))
                .map(({ at }) => at),
        ).toEqual([]);
    });
});
