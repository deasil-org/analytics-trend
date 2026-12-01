import type { DefaultTheme } from "vitepress";
import { docsT, localeOfPath, type DocsLocale } from "../i18n/index.ts";

// What DocEyebrow.vue shows above a page's heading. A function of the page's path and the guides' sidebar, so it is
// tested here rather than through a rendered page.
export type Eyebrow = { kind: "section"; text: string } | null;

// A translated page's path starts with its language (fr/guide/goals.md), and
// its sidebar's links with the same prefix; the sections are named in it.
export function eyebrowFor(
    relativePath: string,
    sidebar: DefaultTheme.SidebarItem[],
    locale: DocsLocale = "en",
): Eyebrow {
    const full = `/${relativePath.replace(/\.md$/, "")}`;
    const pageLocale = localeOfPath(relativePath);
    const path = pageLocale === "en" ? full : full.slice(pageLocale.length + 1);
    const group = sidebar.find((item) => item.items?.some((child) => child.link === full));
    if (!group?.text) return null;
    // The Reference group's pages are reference pages; every other group's are
    // guides, named after the section they sit in.
    return {
        kind: "section",
        text: path.startsWith("/reference/")
            ? group.text
            : docsT(locale)("eyebrowGuide", { section: group.text }),
    };
}
