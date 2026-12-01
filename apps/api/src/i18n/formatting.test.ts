import { readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";

// The rule, as on the web (apps/web/app/i18n/formatting.test.ts):
// dates and numbers in what a person reads, the emails and the errors, are
// written by the platform's own Intl in the reader's language, English
// included. So every Intl and toLocale* call is given that language, never an
// English region chosen by hand ("en-GB" for English) or none at all (the
// server's), and no catalog puts a percent sign after a number, which only
// Intl knows how to place ("12 %" in French). A call whose result nobody
// reads says so with "// not shown to anyone".

const src = join(import.meta.dirname, "..");

const files = (dir: string): string[] =>
    readdirSync(dir, { withFileTypes: true }).flatMap((entry) =>
        entry.isDirectory()
            ? files(join(dir, entry.name))
            : /\.tsx?$/.test(entry.name) && !/\.test\.tsx?$/.test(entry.name)
              ? [join(dir, entry.name)]
              : [],
    );

const PATTERNS = [
    /["'`]en-(US|CA|GB)["'`]/,
    /\.toLocale(Date|Time)?String\(\s*\)/,
    /new Intl\.\w+\(\s*(\)|undefined|\{)/,
    /\[\s*"Jan",\s*"Feb"/,
];

const lines = (file: string) =>
    readFileSync(file, "utf8")
        .split("\n")
        .map((line, index) => ({
            line,
            at: `${relative(src, file).replaceAll("\\", "/")}:${index + 1} ${line.trim()}`,
        }));

describe("formatting", () => {
    it("is given the reader's language, never English or none", () => {
        const found = files(src)
            .flatMap(lines)
            .filter(
                ({ line }) =>
                    !/^\s*(\/\/|\/?\*)/.test(line) &&
                    !line.includes("// not shown to anyone") &&
                    PATTERNS.some((pattern) => pattern.test(line)),
            );
        expect(found.map(({ at }) => at)).toEqual([]);
    });

    it("leaves a percentage's sign to Intl, never to a catalog", () => {
        const found = files(join(src, "i18n", "messages"))
            .flatMap(lines)
            .filter(({ line }) => /\{\w+\}\s?%/.test(line));
        expect(found.map(({ at }) => at)).toEqual([]);
    });
});
