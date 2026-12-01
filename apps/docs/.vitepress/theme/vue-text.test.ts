import { readdirSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { describe, expect, it } from "vitest";

// The rule in the docs' own components: new text is always
// translated. Words a person reads come from the
// catalogs (i18n/messages), so text written in a template is text one
// language gets and four do not. The web app's guard does the same for its
// components (apps/web/app/i18n/hardcoded-text.test.ts).

// Vue's own template compiler, from the Vue that VitePress already brings.
const { parse } = createRequire(createRequire(import.meta.url).resolve("vitepress"))(
    "vue/compiler-sfc",
) as typeof import("@vue/compiler-sfc");

const READ_ATTRIBUTES = new Set(["aria-label", "title", "alt", "placeholder", "label", "caption"]);
// Not language: the brand, separators and the keyboard's own key names.
const NOT_LANGUAGE = new Set(["AnalyticsTrend", "Deasil", "DB-IP", "·", "→", "—", "©", "/"]);

type Node = {
    type: number;
    tag?: string;
    content?: unknown;
    props?: { type: number; name: string; value?: { content: string } }[];
    children?: Node[];
};

/** The words in a component's template: its text, and the attributes a person reads or hears. */
export function textsOf(source: string): string[] {
    const { descriptor } = parse(source);
    const found: string[] = [];
    const visit = (node: Node, inCode: boolean) => {
        // 1 is an element, 2 is text.
        if (node.type === 2 && !inCode) {
            const text = String(node.content).replace(/\s+/g, " ").trim();
            if (/\p{L}/u.test(text)) found.push(text);
        }
        if (node.type === 1) {
            for (const prop of node.props ?? []) {
                // 6 is a static attribute; a bound one (:aria-label) is an expression.
                if (
                    prop.type === 6 &&
                    READ_ATTRIBUTES.has(prop.name) &&
                    prop.value &&
                    /\p{L}/u.test(prop.value.content)
                )
                    found.push(prop.value.content);
            }
        }
        // A diagram's code (utm_source=newsletter, localStorage) is set in t-mono.
        const mono = (node.props ?? []).some(
            (prop) =>
                prop.type === 6 &&
                prop.name === "class" &&
                /\bt-mono\b/.test(prop.value?.content ?? ""),
        );
        const code = inCode || mono || ["code", "pre", "kbd"].includes(node.tag ?? "");
        for (const child of node.children ?? []) visit(child, code);
    };
    if (descriptor.template) visit(descriptor.template.ast as unknown as Node, false);
    return found.filter((text) => !NOT_LANGUAGE.has(text));
}

const theme = import.meta.dirname;
const components = readdirSync(theme).filter((name) => name.endsWith(".vue"));

describe("the docs theme's components", () => {
    it("never write their words in a template", () => {
        const found = components.flatMap((name) =>
            textsOf(readFileSync(path.join(theme, name), "utf8")).map(
                (text) => `${name}: "${text}"`,
            ),
        );
        expect(
            found,
            "Move these into .vitepress/i18n/messages, or a diagram's .words.ts, in all five languages.",
        ).toEqual([]);
    });

    it("reads a diagram's t-mono text as code", () => {
        expect(
            textsOf(
                `<template><text class="t-mono" x="0">utm_source=newsletter</text><text class="t" x="0">Source</text></template>`,
            ),
        ).toEqual(["Source"]);
    });

    it("finds a template's text and the attributes people read, but not code", () => {
        expect(
            textsOf(
                `<template><p title="Hi there">Hello <b>you</b></p><code>npm i</code><a :aria-label="label" class="x">{{ t("k") }}</a></template>`,
            ),
        ).toEqual(["Hi there", "Hello", "you"]);
    });
});
