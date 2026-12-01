import { describe, expect, it } from "vitest";
import type { DefaultTheme } from "vitepress";
import config from "../config.ts";
import { guideSidebar } from "../locales.ts";
import { LOCALES, pagesOf } from "../../docs-pages.ts";
import { eyebrowFor } from "./eyebrow.ts";

const sidebar = (config.themeConfig!.sidebar as Record<string, DefaultTheme.SidebarItem[]>)["/"]!;

describe("the line above a page's heading", () => {
    it("names a guide's sidebar section", () => {
        expect(eyebrowFor("guide/install-web.md", sidebar)).toEqual({
            kind: "section",
            text: "Developers / Guide",
        });
        expect(eyebrowFor("guide/accounts.md", sidebar)).toEqual({
            kind: "section",
            text: "Your account / Guide",
        });
    });

    it("names the reference as the reference", () => {
        expect(eyebrowFor("reference/web-sdk.md", sidebar)).toEqual({
            kind: "section",
            text: "Reference",
        });
    });

    it("names a translated page's section in its own language", () => {
        const french = guideSidebar("fr");
        expect(eyebrowFor("fr/guide/accounts.md", french, "fr")).toEqual({
            kind: "section",
            text: "Votre compte / Guide",
        });
        expect(eyebrowFor("de/guide/install-web.md", guideSidebar("de"), "de")).toEqual({
            kind: "section",
            text: "Entwickler / Anleitung",
        });
        expect(eyebrowFor("fr/reference/web-sdk.md", french, "fr")).toEqual({
            kind: "section",
            text: "Référence",
        });
    });

    // Every page in the sidebar, in every language, says where it sits.
    it.each(LOCALES)("names the section of every guide and reference page, in %s", (locale) => {
        const path = (page: string) => (locale === "en" ? page : `${locale}/${page}`);
        for (const page of [...pagesOf(locale, "guide"), ...pagesOf(locale, "reference")]) {
            expect(eyebrowFor(path(page), guideSidebar(locale), locale), page).toMatchObject({
                kind: "section",
                text: expect.any(String),
            });
        }
    });

    it("shows nothing on a page outside the sidebar", () => {
        expect(eyebrowFor("index.md", sidebar)).toBeNull();
        expect(eyebrowFor("404.md", sidebar)).toBeNull();
    });
});
