import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

// React Router removes server code from a route's loader, action, middleware
// and headers only. A server module used anywhere else in a route file is
// pulled into the browser bundle, and the production build refuses it
// ("Server-only module referenced by client"). The tests and the typecheck
// never run that build, so this checks the rule on the source: whatever a
// route imports from a .server module is used inside those exports alone.

const DIR = import.meta.dirname;
const STRIPPED = ["loader", "action", "middleware", "headers"];

/** The text of each stripped export's body, found by matching its braces. */
function strippedBodies(source: string): [number, number][] {
    const ranges: [number, number][] = [];
    const start = new RegExp(`export (?:async )?function (?:${STRIPPED.join("|")})\\b`, "g");
    for (const match of source.matchAll(start)) {
        // The parameter list, by its own parentheses (a destructured parameter
        // has braces of its own).
        let index = source.indexOf("(", match.index);
        for (let parens = 0; index < source.length; index += 1) {
            if (source[index] === "(") parens += 1;
            else if (source[index] === ")" && --parens === 0) break;
        }
        // Then past a return type, whose brackets can hold braces too
        // (Promise<{ notice: string }>), to the body's opening brace.
        for (let depth = 0, at = index + 1; at < source.length; at += 1) {
            const char = source[at]!;
            if (char === "{" && depth === 0) {
                index = at;
                break;
            }
            if ("<({[".includes(char)) depth += 1;
            else if (">)}]".includes(char)) depth -= 1;
        }
        let depth = 0;
        let end = index;
        for (; end < source.length; end += 1) {
            if (source[end] === "{") depth += 1;
            else if (source[end] === "}") {
                depth -= 1;
                if (depth === 0) break;
            }
        }
        ranges.push([match.index, end]);
    }
    return ranges;
}

function serverNames(source: string): string[] {
    const names: string[] = [];
    for (const match of source.matchAll(
        /import\s*\{([^}]*)\}\s*from\s*"[^"]*\.server(?:\.ts)?"/g,
    )) {
        for (const part of match[1]!.split(",")) {
            const name = part
                .trim()
                .replace(/^type\s+/, "")
                .split(/\s+as\s+/)
                .pop()!
                .trim();
            if (name && !part.trim().startsWith("type ")) names.push(name);
        }
    }
    return names;
}

describe("route modules and server code", () => {
    const files = readdirSync(DIR).filter(
        (name) => /\.(tsx|ts)$/.test(name) && !/\.(test|stories)\./.test(name),
    );

    it.each(files)("%s uses server imports only in its loader or action", (file) => {
        const source = readFileSync(path.join(DIR, file), "utf8");
        const names = serverNames(source);
        if (names.length === 0) return;
        const inside = strippedBodies(source);
        const body = source.replace(/^import[^;]*;$/gm, (line) => " ".repeat(line.length));
        const outside = names.filter((name) =>
            [...body.matchAll(new RegExp(`\\b${name}\\b`, "g"))].some(
                (use) => !inside.some(([from, to]) => use.index >= from && use.index <= to),
            ),
        );
        expect(outside, `${file} uses ${outside.join(", ")} outside its loader or action`).toEqual(
            [],
        );
    });
});
