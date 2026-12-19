import type { DefaultTheme, LocaleConfig } from "vitepress";
import { LOCALE_NAMES, LOCALES } from "../../web/app/i18n/locales.ts";
import { docsT, localePrefix, type DocsKey, type DocsLocale } from "./i18n/index.ts";

// The docs in five languages: VitePress's own locales,
// English at the root where it always was, the others under /fr/, /es/, /pt/
// and /de/, each with the same pages at the same paths.

// The guides' and reference's sidebar, shared by every page:
// each group and page by its catalog key, in every language the same order.
const GUIDES: [DocsKey, [DocsKey, string][]][] = [
    ["groupIntroduction", [["pageWhatIs", "/guide/what-is-analyticstrend"]]],
    [
        "groupAccount",
        [
            ["pageAccounts", "/guide/accounts"],
            ["pageProjects", "/guide/projects"],
            ["pageReports", "/guide/reports"],
            ["pageMembers", "/guide/members-and-roles"],
            ["pagePlans", "/guide/plans-and-usage"],
            ["pageOrganizations", "/guide/organizations"],
            ["pageImport", "/guide/import"],
        ],
    ],
    ["groupSelfHosting", [["pageSelfHosting", "/guide/self-hosting"]]],
    [
        "groupMeasuring",
        [
            ["pageEvents", "/guide/events"],
            ["pageGoals", "/guide/goals"],
            ["pageFunnels", "/guide/funnels"],
            ["pageJourneys", "/guide/journeys"],
            ["pageVersions", "/guide/versions"],
        ],
    ],
    [
        "groupDevelopers",
        [
            ["pageInstallChrome", "/guide/install-chrome"],
            ["pageInstallFirefox", "/guide/install-firefox"],
            ["pageInstallApp", "/guide/install-app"],
            ["pageInstallWxt", "/guide/install-wxt"],
            ["pageInstallPlasmo", "/guide/install-plasmo"],
            ["pageInstallCrxjs", "/guide/install-crxjs"],
            ["pageInstallWeb", "/guide/install-web"],
            ["pageInstallWordpress", "/guide/install-wordpress"],
            ["pageInstallGtm", "/guide/install-gtm"],
            ["pageInstallWebflow", "/guide/install-webflow"],
            ["pageInstallGhost", "/guide/install-ghost"],
            ["pageStorage", "/guide/storage"],
            ["pageConnectAi", "/guide/connect-ai"],
            ["pageNaming", "/guide/naming"],
            ["pageStorePolicy", "/guide/store-policy"],
        ],
    ],
    [
        "groupReference",
        [
            ["pageExtensionSdk", "/reference/extension-sdk"],
            ["pageWebSdk", "/reference/web-sdk"],
            ["pageMcpTools", "/reference/mcp-tools"],
            ["pageCollectorApi", "/reference/collector-api"],
            ["pageCapabilities", "/reference/capabilities"],
            ["pageLimits", "/reference/limits"],
        ],
    ],
];

export function guideSidebar(locale: DocsLocale): DefaultTheme.SidebarItem[] {
    const t = docsT(locale);
    const prefix = localePrefix(locale);
    return GUIDES.map(([group, pages]) => ({
        text: t(group),
        items: pages.map(([page, link]) => ({ text: t(page), link: `${prefix}${link}` })),
    }));
}

// The pages of one of the guides' sidebar groups, as a pattern for a top-bar
// item's activeMatch: the item for a section is underlined on every page in
// it, and a page added to the group is covered with
// it. Links are letters, digits, hyphens and slashes, so need no escaping.
function sectionMatch(locale: DocsLocale, group: DocsKey, except: string[] = []): string {
    const links = GUIDES.find(([key]) => key === group)![1]
        .map(([, link]) => link)
        .filter((link) => !except.includes(link));
    return `^(${links.map((link) => `${localePrefix(locale)}${link}`).join("|")})$`;
}

// Two audiences, so two ways in: the people who use the dashboard and manage
// an account, and the developers who put the SDK in a product. Often the same
// person, rarely looking for both at once.
export function topNav(locale: DocsLocale): DefaultTheme.NavItem[] {
    const t = docsT(locale);
    const p = localePrefix(locale);
    return [
        // Store policy has an item of its own, so it is left out of Developers.
        {
            text: t("navAccount"),
            link: `${p}/guide/accounts`,
            activeMatch: sectionMatch(locale, "groupAccount"),
        },
        {
            text: t("navDevelopers"),
            link: `${p}/guide/install-web`,
            activeMatch: sectionMatch(locale, "groupDevelopers", ["/guide/store-policy"]),
        },
        {
            text: t("navReference"),
            link: `${p}/reference/extension-sdk`,
            activeMatch: `^${p}/reference/`,
        },
        {
            text: t("navStorePolicy"),
            link: `${p}/guide/store-policy`,
            activeMatch: `^${p}/guide/store-policy$`,
        },
        // The articles are their own build's pages: a target leaves them to the
        // browser rather than this build's router (article-links.ts).
        {
            text: t("navArticles"),
            link: `${p}/articles/`,
            target: "_self",
            activeMatch: `^${p}/articles/`,
        },
    ];
}

export function sidebars(locale: DocsLocale): DefaultTheme.SidebarMulti {
    const p = localePrefix(locale);
    return {
        [`${p}/`]: guideSidebar(locale),
    };
}

/** VitePress's own words, in one language. */
function themeWords(locale: DocsLocale): DefaultTheme.Config {
    const t = docsT(locale);
    return {
        // The product's name beside the logo, as before each language had a title of
        // its own: without this the top bar would show the title ("AnalyticsTrend Docs").
        siteTitle: "AnalyticsTrend",
        docFooter: { prev: t("previous"), next: t("next") },
        outline: { label: t("onThisPage") },
        returnToTopLabel: t("returnToTop"),
        sidebarMenuLabel: t("menu"),
        darkModeSwitchLabel: t("appearance"),
        lightModeSwitchTitle: t("switchToLight"),
        darkModeSwitchTitle: t("switchToDark"),
        langMenuLabel: t("changeLanguage"),
        skipToContentLabel: t("skipToContent"),
        notFound: {
            title: t("notFoundTitle"),
            quote: t("notFoundQuote"),
            linkText: t("notFoundLink"),
            linkLabel: t("notFoundLinkLabel"),
        },
    };
}

/** Local search's own words, in one language. */
export function searchWords(locale: DocsLocale) {
    const t = docsT(locale);
    return {
        button: { buttonText: t("searchButton"), buttonAriaLabel: t("searchButton") },
        modal: {
            displayDetails: t("searchDetails"),
            resetButtonTitle: t("searchReset"),
            backButtonTitle: t("searchBack"),
            noResultsText: t("searchNoResults"),
            footer: {
                selectText: t("searchSelect"),
                selectKeyAriaLabel: t("searchSelectKey"),
                navigateText: t("searchNavigate"),
                navigateUpKeyAriaLabel: t("searchUpKey"),
                navigateDownKeyAriaLabel: t("searchDownKey"),
                closeText: t("searchClose"),
                closeKeyAriaLabel: t("searchCloseKey"),
            },
        },
    };
}

export function docsLocales(): LocaleConfig<DefaultTheme.Config> {
    const config: LocaleConfig<DefaultTheme.Config> = {
        // English keeps the nav and sidebars config.ts gives every page; only
        // VitePress's own words are named here, as VitePress writes them.
        root: {
            label: LOCALE_NAMES.en,
            lang: "en",
            title: docsT("en")("docsTitle"),
            themeConfig: themeWords("en"),
        },
    };
    for (const locale of LOCALES.filter((each) => each !== "en")) {
        config[locale] = {
            label: LOCALE_NAMES[locale],
            lang: locale,
            link: `/${locale}/`,
            title: docsT(locale)("docsTitle"),
            description: docsT(locale)("siteDescription"),
            themeConfig: { ...themeWords(locale), nav: topNav(locale), sidebar: sidebars(locale) },
        };
    }
    return config;
}
