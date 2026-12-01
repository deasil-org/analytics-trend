import { describe, expect, it } from "vitest";
import { DARK, LIGHT } from "../../web/app/styles/tokens.ts";
import { CODE_THEME } from "./code-theme.ts";
import config from "./config.ts";

// Code is highlighted in the dashboard's code colours, which are the same in
// both themes, so a block reads the same on either.
const colourOf = (scope: string) =>
    CODE_THEME.tokenColors
        ?.find((rule) => [rule.scope].flat().includes(scope))
        ?.settings.foreground?.toLowerCase();

describe("the docs' code colours", () => {
    it("are the dashboard's code tokens, the same in light and dark", () => {
        for (const name of [
            "codeSurface",
            "codeText",
            "codeKeyword",
            "codeString",
            "codeComment",
            "codeFunction",
        ] as const) {
            expect(LIGHT[name], name).toBe(DARK[name]);
        }
        expect(CODE_THEME.colors?.["editor.background"]).toBe(LIGHT.codeSurface);
        expect(CODE_THEME.colors?.["editor.foreground"]).toBe(LIGHT.codeText);
        expect(colourOf("comment")).toBe(LIGHT.codeComment);
        expect(colourOf("keyword")).toBe(LIGHT.codeKeyword);
        expect(colourOf("string")).toBe(LIGHT.codeString);
        expect(colourOf("entity.name.function")).toBe(LIGHT.codeFunction);
    });

    it("use only those tokens", () => {
        const allowed = new Set([
            LIGHT.codeText,
            LIGHT.codeKeyword,
            LIGHT.codeString,
            LIGHT.codeComment,
            LIGHT.codeFunction,
        ]);
        for (const rule of CODE_THEME.tokenColors ?? [])
            expect(allowed, String(rule.scope)).toContain(rule.settings.foreground);
    });

    it("highlight every page's code with them, in both themes", () => {
        expect(config.markdown?.theme).toEqual({ light: CODE_THEME, dark: CODE_THEME });
    });
});
