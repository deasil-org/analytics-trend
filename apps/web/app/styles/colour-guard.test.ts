import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";

// Every colour is a token, defined once in tokens.css. A literal
// anywhere else is a colour that dark mode, the contrast tests and the next
// redesign cannot see.
const APP = join(import.meta.dirname, "..");
const LITERAL = /#[0-9a-fA-F]{3,8}\b|\b(?:rgba?|hsla?|oklch|oklab|lab|lch)\(/;
const TSX_COLOUR =
    /(?:fill|stroke|stopColor|color|background(?:Color)?)\s*[=:]\s*["'{]\s*["']?(?:#[0-9a-fA-F]{3,8}|(?:rgba?|hsla?)\()/;

function files(dir: string, pattern: RegExp): string[] {
    return readdirSync(dir).flatMap((name) => {
        const path = join(dir, name);
        return statSync(path).isDirectory()
            ? files(path, pattern)
            : pattern.test(name)
              ? [path]
              : [];
    });
}

function offending(paths: string[], pattern: RegExp): string[] {
    return paths.flatMap((path) =>
        readFileSync(path, "utf8")
            .split("\n")
            .map((line, i) => [line, i + 1] as const)
            .filter(([line]) => pattern.test(line) && !/^\s*(\/\/|\/?\*)/.test(line))
            .map(([, n]) => `${relative(APP, path)}:${n}`),
    );
}

describe("colours", () => {
    it("are written only in tokens.css among the stylesheets", () => {
        const sheets = files(APP, /\.css$/).filter((path) => !path.endsWith("tokens.css"));
        expect(offending(sheets, LITERAL)).toEqual([]);
    });

    it("are never written into a component's markup", () => {
        const components = files(APP, /\.tsx$/).filter(
            (path) => !/\.(test|stories)\.tsx$/.test(path),
        );
        expect(offending(components, TSX_COLOUR)).toEqual([]);
    });

    it("animate only for people who have not asked for less motion", () => {
        // Every rule that animates sits inside a no-preference media block.
        for (const path of files(APP, /\.css$/)) {
            const css = readFileSync(path, "utf8");
            const outside = css.replace(
                /@media \(prefers-reduced-motion: no-preference\)\s*\{[\s\S]*?\n\}/g,
                "",
            );
            expect(outside, relative(APP, path)).not.toMatch(/\banimation\s*:/);
        }
    });
});
