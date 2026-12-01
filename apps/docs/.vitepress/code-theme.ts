import { LIGHT } from "../../web/app/styles/tokens.ts";

// The colours VitePress highlights code with: the dashboard's code tokens, not
// one of Shiki's bundled themes. A code block is a
// dark panel in both themes, the way a terminal is, so the one theme serves
// light and dark alike, and every value comes from tokens.ts.
//
// Typed here rather than with Shiki's own type: Shiki is VitePress's
// dependency, not the docs', and the shape is all VitePress needs.
type CodeTheme = {
    name: string;
    type: "dark";
    colors: Record<string, string>;
    tokenColors: {
        scope: string | string[];
        settings: { foreground: string; fontStyle?: string };
    }[];
};

const rule = (scope: string[], foreground: string, fontStyle?: string) => ({
    scope,
    settings: fontStyle ? { foreground, fontStyle } : { foreground },
});

export const CODE_THEME: CodeTheme = {
    name: "analyticstrend-code",
    type: "dark",
    colors: { "editor.background": LIGHT.codeSurface, "editor.foreground": LIGHT.codeText },
    tokenColors: [
        rule(["comment", "punctuation.definition.comment"], LIGHT.codeComment, "italic"),
        rule(
            [
                "string",
                "string.quoted",
                "string.template",
                "punctuation.definition.string",
                "markup.inline.raw",
            ],
            LIGHT.codeString,
        ),
        rule(
            [
                "keyword",
                "storage",
                "storage.type",
                "storage.modifier",
                "keyword.control",
                "constant.language",
                "constant.numeric",
                "support.type.property-name.json",
                "entity.name.tag",
                "variable.language",
            ],
            LIGHT.codeKeyword,
        ),
        rule(
            [
                "entity.name.function",
                "support.function",
                "meta.function-call",
                "entity.name.type",
                "support.class",
            ],
            LIGHT.codeFunction,
        ),
        rule(
            [
                "variable",
                "punctuation",
                "meta.brace",
                "keyword.operator",
                "entity.other.attribute-name",
                "meta.object-literal.key",
            ],
            LIGHT.codeText,
        ),
    ],
};
