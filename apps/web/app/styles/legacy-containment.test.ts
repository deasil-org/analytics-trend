import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { LIBRARY_EXCLUSION, withoutLibraryExclusion } from "./legacy-containment.ts";

// While the screens move to deasil-components, two sets of styles share the
// page. The library's are in cascade layers, so any unlayered rule of ours
// outranks them whatever its specificity: left alone, base.css's rule for
// every `button` would repaint the library's Button, and its `input` rule
// would draw a second border inside the library's field. So each rule of
// ours that styles a bare element steps aside for an element the library
// draws, which is any element with a class that starts `dc-`.
const APP = join(import.meta.dirname, "..");
const css = readFileSync(join(import.meta.dirname, "base.css"), "utf8").replace(
    /\/\*[\s\S]*?\*\//g,
    "",
);

// The elements the library also draws with a class of its own. Its page
// views draw the landmarks and lists too: a layout's main, a sidebar's list.
const SHARED = [
    "button",
    "a",
    "label",
    "input",
    "select",
    "textarea",
    "p",
    "h1",
    "h2",
    "h3",
    "fieldset",
    "legend",
    "table",
    "th",
    "td",
    "main",
    "ul",
    "code",
    "pre",
    "figure",
    "caption",
    "kbd",
];

const selectors = [...css.matchAll(/([^{}@;]+)\{/g)]
    .flatMap(([, list]) => list!.split(",").map((each) => each.trim()))
    .filter(Boolean);

// The compound a selector ends on: what it styles.
const subject = (selector: string) => selector.split(/\s*[>+~]\s*|\s+/).at(-1)!;

function files(dir: string, extension: RegExp): string[] {
    return readdirSync(dir).flatMap((name) => {
        const path = join(dir, name);
        if (statSync(path).isDirectory()) return files(path, extension);
        return extension.test(name) ? [path] : [];
    });
}

describe("our element rules beside the component library", () => {
    it("finds the rules it checks", () => {
        expect(selectors).toContain(`button${LIBRARY_EXCLUSION}`);
        expect(selectors.length).toBeGreaterThan(200);
    });

    it("leaves every element the library draws to the library", () => {
        const bare = selectors.filter((selector) => {
            // A selector that names one of our classes or ids can only match our own markup.
            if (/[.#]/.test(withoutLibraryExclusion(selector))) return false;
            const tag = /^[a-z][a-z0-9]*/.exec(subject(selector))?.[0];
            return tag !== undefined && SHARED.includes(tag);
        });
        expect(bare.length).toBeGreaterThan(30);
        expect(bare.filter((selector) => !subject(selector).includes(LIBRARY_EXCLUSION))).toEqual(
            [],
        );
    });

    it("leaves the focus ring of what the library draws to the library", () => {
        // The library rings a field around its input. Ours would outline the
        // input inside that ring, a second ring on every focused field.
        expect(selectors).toContain(`:focus-visible${LIBRARY_EXCLUSION}`);
        expect(selectors).not.toContain(":focus-visible");
    });

    it("leaves a role=button the library draws to the library", () => {
        expect(selectors).toContain(`[role="button"]${LIBRARY_EXCLUSION}`);
        expect(selectors).not.toContain('[role="button"]');
    });

    it("spaces the children of our own forms only", () => {
        // The library's Form spaces its fields itself; ours would add a second gap.
        expect(selectors).toContain(`form${LIBRARY_EXCLUSION} > * + *`);
        expect(selectors).not.toContain("form > * + *");
    });

    it("adds nothing to a rule's weight", () => {
        // :where() counts for nothing, so no rule of ours changes rank against another.
        expect(LIBRARY_EXCLUSION).toMatch(/^:where\(.*\)$/);
    });

    it("loads library.css after base.css, whose element rules it answers", () => {
        expect(readFileSync(join(APP, "root.tsx"), "utf8")).toContain(
            'import "./styles/base.css";\nimport "./styles/library.css";',
        );
    });

    it("keeps the prefix dc- for the library, so the exclusion never hides an element of ours", () => {
        // A stylesheet of ours may name one of the library's classes, to style
        // what the library draws (styles/library.css). What it may not have is a
        // class of its own with dc- inside it, which the exclusion would match.
        const named = files(APP, /\.css$/)
            .filter((path) => !path.includes("node_modules"))
            .flatMap((path) =>
                [...readFileSync(path, "utf8").matchAll(/\.([a-zA-Z][\w-]*)/g)].map(
                    (match) => match[1]!,
                ),
            )
            .filter((name) => name.includes("dc-") && !name.startsWith("dc-"));
        expect(named).toEqual([]);
        // And no element of ours is given a class the library's are known by.
        const written = files(APP, /\.tsx$/)
            .flatMap((path) =>
                [...readFileSync(path, "utf8").matchAll(/className="([^"]*)"/g)].flatMap((match) =>
                    match[1]!.split(/\s+/),
                ),
            )
            .filter((name) => name.includes("dc-"));
        expect(written).toEqual([]);
    });
});
