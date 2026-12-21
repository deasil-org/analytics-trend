import { describe, expect, it } from "vitest";
import type { DefaultTheme } from "vitepress";
import { LOCALE_NAMES } from "../../web/app/i18n/locales.ts";
import { SAME_AS_ENGLISH } from "./i18n/index.ts";
import { docsLocales } from "./locales.ts";
import config from "./config.ts";

// The docs in five languages: VitePress's own locales,
// English at the root as it always was, the others under /fr/, /es/, /pt/, /de/.

const locales = docsLocales();
const others = ["fr", "es", "pt", "de"] as const;
type Linked = { link?: string; items?: Linked[] };
const links = (items: Linked[]): string[] =>
    items.flatMap((item) => [...(item.link ? [item.link] : []), ...links(item.items ?? [])]);
const sidebarLinks = (sidebar: DefaultTheme.Sidebar | undefined, key: string) =>
    links((sidebar as Record<string, Linked[]>)[key] ?? []);

// The English nav and guides' sidebar as they were before there were
// translations, which adding them left alone.
const ENGLISH_NAV = [
    { text: "Your account", link: "/guide/accounts" },
    { text: "Developers", link: "/guide/install-web" },
    { text: "Reference", link: "/reference/extension-sdk" },
    { text: "Store policy", link: "/guide/store-policy" },
    { text: "Articles", link: "/articles/" },
];
const ENGLISH_GUIDES = [
    ["Introduction", [["What is AnalyticsTrend", "/guide/what-is-analyticstrend"]]],
    [
        "Your account",
        [
            ["Accounts and signing in", "/guide/accounts"],
            ["Projects and write keys", "/guide/projects"],
            ["Reading your reports", "/guide/reports"],
            ["Members and roles", "/guide/members-and-roles"],
            ["Plans and usage", "/guide/plans-and-usage"],
            ["Organizations and domains", "/guide/organizations"],
            ["Importing history", "/guide/import"],
        ],
    ],
    ["Self-hosting", [["Run your own copy", "/guide/self-hosting"]]],
    [
        "Measuring",
        [
            ["Tracking events", "/guide/events"],
            ["Goals", "/guide/goals"],
            ["Funnels", "/guide/funnels"],
            ["Journeys", "/guide/journeys"],
            ["Versions", "/guide/versions"],
        ],
    ],
    [
        "Developers",
        [
            ["Install in a Chrome extension", "/guide/install-chrome"],
            ["Install in a Firefox extension", "/guide/install-firefox"],
            ["Install in an app", "/guide/install-app"],
            ["Install with WXT", "/guide/install-wxt"],
            ["Install with Plasmo", "/guide/install-plasmo"],
            ["Install with CRXJS", "/guide/install-crxjs"],
            ["Install on a website", "/guide/install-web"],
            ["Install on WordPress", "/guide/install-wordpress"],
            ["Install with Google Tag Manager", "/guide/install-gtm"],
            ["Install on Webflow", "/guide/install-webflow"],
            ["Install on Ghost", "/guide/install-ghost"],
            ["When to turn Storage on", "/guide/storage"],
            ["Connect an AI assistant", "/guide/connect-ai"],
            ["Naming events and properties", "/guide/naming"],
            ["Store policy and privacy", "/guide/store-policy"],
        ],
    ],
    [
        "Reference",
        [
            ["Extension SDK", "/reference/extension-sdk"],
            ["Web SDK", "/reference/web-sdk"],
            ["MCP tools", "/reference/mcp-tools"],
            ["Collector HTTP API", "/reference/collector-api"],
            ["Capabilities and limits", "/reference/capabilities"],
            ["Collector limits", "/reference/limits"],
        ],
    ],
] as const;

describe("the docs' languages", () => {
    it("are the five, English at the root", () => {
        expect(Object.keys(locales)).toEqual(["root", "fr", "es", "pt", "de"]);
        expect(locales.root!.lang).toBe("en");
        expect(locales.root!.label).toBe(LOCALE_NAMES.en);
        for (const locale of others) {
            expect(locales[locale]!.lang).toBe(locale);
            expect(locales[locale]!.link).toBe(`/${locale}/`);
            expect(locales[locale]!.label).toBe(LOCALE_NAMES[locale]);
        }
    });

    it("keep English exactly as it was", () => {
        const theme = config.themeConfig!;
        expect(
            (theme.nav as DefaultTheme.NavItemWithLink[]).map(({ text, link }) => ({ text, link })),
        ).toEqual(ENGLISH_NAV);
        const guides = (theme.sidebar as Record<string, DefaultTheme.SidebarItem[]>)["/"]!;
        expect(
            guides.map((group) => [group.text, group.items!.map((item) => [item.text, item.link])]),
        ).toEqual(ENGLISH_GUIDES);
        expect(theme.docFooter).toEqual({ prev: "Previous", next: "Next" });
    });

    // Every page's tab and search result reads "<page> | <docs title>". With the same
    // "AnalyticsTrend" in every language, a page whose name is the same word in two
    // languages (Funnels, Versions) had the same title twice, and the five home pages
    // were all just "AnalyticsTrend": Bing reports both as duplicate titles. The top
    // bar still shows the product's name alone.
    it("give each language's docs a title of its own, and keep the name in the top bar", () => {
        const titles = Object.values(locales).map((locale) => locale.title);
        expect(titles.every((title) => title?.includes("AnalyticsTrend"))).toBe(true);
        expect(titles).not.toContain("AnalyticsTrend");
        expect(new Set(titles).size).toBe(titles.length);
        for (const locale of Object.values(locales))
            expect(locale.themeConfig!.siteTitle).toBe("AnalyticsTrend");
    });

    it.each(others)("link every %s nav and sidebar item inside that language", (locale) => {
        const theme = locales[locale]!.themeConfig!;
        const english = config.themeConfig!;
        const strip = (link: string) => link.replace(new RegExp(`^/${locale}(?=/)`), "");
        const nav = links(theme.nav as Linked[]);
        expect(
            nav.every((link) => link.startsWith(`/${locale}/`)),
            nav.join(" "),
        ).toBe(true);
        expect(nav.map(strip)).toEqual(links(english.nav as Linked[]));
        const guides = sidebarLinks(theme.sidebar, `/${locale}/`);
        expect(
            guides.every((link) => link.startsWith(`/${locale}/`)),
            guides.join(" "),
        ).toBe(true);
        expect(guides.map(strip)).toEqual(sidebarLinks(english.sidebar, "/"));
        expect(Object.keys(theme.sidebar as object)).toEqual([`/${locale}/`]);
    });

    it.each(others)("translate the default theme's own words into %s", (locale) => {
        const theme = locales[locale]!.themeConfig!;
        const english = locales.root!.themeConfig!;
        const words = (each: DefaultTheme.Config) => [
            each.docFooter?.prev,
            each.docFooter?.next,
            (each.outline as { label?: string } | undefined)?.label,
            each.returnToTopLabel,
            each.sidebarMenuLabel,
            each.darkModeSwitchLabel,
            each.lightModeSwitchTitle,
            each.darkModeSwitchTitle,
            each.langMenuLabel,
            each.skipToContentLabel,
            each.notFound?.title,
            each.notFound?.quote,
            each.notFound?.linkText,
        ];
        const translated = words(theme);
        expect(translated.every((word) => typeof word === "string" && word.length > 0)).toBe(true);
        // "Menu" is French and Portuguese for Menu (SAME_AS_ENGLISH).
        const same = (SAME_AS_ENGLISH.menu ?? []).includes(locale) ? ["Menu"] : [];
        translated.forEach((word, index) => {
            if (!same.includes(word!))
                expect(word, `word ${index}`).not.toBe(words(english)[index]);
        });
        expect(locales[locale]!.description).not.toBe(locales.root!.description);
    });

    it.each(others)("translate local search into %s", (locale) => {
        const search = config.themeConfig!.search as {
            options: {
                locales: Record<string, { translations: { button: { buttonText: string } } }>;
            };
        };
        expect(search.options.locales[locale]!.translations.button.buttonText).not.toBe("Search");
    });
});
