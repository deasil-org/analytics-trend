import { describe, expect, it } from "vitest";
import type { DefaultTheme } from "vitepress";
import config from "./config.ts";

// The top bar underlines the section the reader is in, so each item has to claim the pages of its sidebar section and
// no other. VitePress tests an item's activeMatch against the page's path with
// its extension and any trailing "index" removed, which is what `path` does.
const nav = config.themeConfig?.nav as DefaultTheme.NavItemWithLink[];
const sidebar = config.themeConfig?.sidebar as Record<string, DefaultTheme.SidebarItem[]>;
const path = (link: string) => link.replace(/(^|\/)index$/, "$1");
const active = (page: string) =>
    nav
        .filter((item) => new RegExp(item.activeMatch ?? "^$").test(path(page)))
        .map((item) => item.text);

// Store policy has its own item, so it is the one section page that leaves
// its sidebar group's item for another.
const EXPECTED: Record<string, string | undefined> = {
    "Your account": "Your account",
    Developers: "Developers",
    Reference: "Reference",
    Introduction: undefined,
    Measuring: undefined,
};

describe("the top bar", () => {
    it("names the five sections, in order", () => {
        expect(nav.map((item) => item.text)).toEqual([
            "Your account",
            "Developers",
            "Reference",
            "Store policy",
            "Articles",
        ]);
    });

    it.each(
        sidebar["/"]!.flatMap((group) =>
            group.items!.map((item) => [item.link!, group.text!] as const),
        ),
    )("marks %s as in its section (%s)", (link, group) => {
        const expected = link === "/guide/store-policy" ? "Store policy" : EXPECTED[group];
        expect(active(link)).toEqual(expected ? [expected] : []);
    });

    it("marks the articles index and every article as Articles", () => {
        for (const link of ["/articles/", "/articles/cookieless-analytics"])
            expect(active(link), link).toEqual(["Articles"]);
    });

    it("marks nothing on the docs home", () => {
        expect(active("/")).toEqual([]);
    });
});
