import { existsSync } from "node:fs";
import path from "node:path";
import { defineConfig, type HeadConfig } from "vitepress";
import { shareImage } from "./share-image.ts";
import { docsT, localeOfPath } from "./i18n/index.ts";
import { docsLocales, searchWords, sidebars, topNav } from "./locales.ts";
import { localeHead, ogImage, withAlternates } from "./seo.ts";
import { THEME_STORAGE_KEY } from "../../web/app/lib/theme.ts";
import { DOCS_LANDING_SCRIPT } from "../../web/app/i18n/landing.ts";
import { withScriptHashes } from "./csp.ts";
import { SYNC_THEME_SCRIPT } from "./theme-sync.ts";
import { CODE_THEME } from "./code-theme.ts";
import { articleLinks } from "./article-links.ts";
import { fontPreloads } from "./font-preloads.ts";
import { withNavBarClasses } from "./nav-bar-classes.ts";

const SITE = "https://analyticstrend.com";
const DOCS = `${SITE}/docs`;

// Whether a page exists in a language, so a page is never offered in one it
// is not yet translated into.
const DOCS_DIR = path.join(import.meta.dirname, "..");
const exists = (relativePath: string) => existsSync(path.join(DOCS_DIR, relativePath));

// The docs site is deliberately VitePress rather than pages inside the React
// Router app: markdown authoring, sidebar navigation, built-in search and
// static output are the whole product here, and rebuilding them would be weeks
// of reinvention for a worse result.
export default defineConfig({
    // Served at analyticstrend.com/docs rather than on a subdomain. Without this
    // every built asset is referenced from the site root and 404s under the
    // prefix, which presents as an unstyled page rather than as an error anyone
    // can read. VitePress rewrites internal links against it too, so pages keep
    // linking to each other as /guide/... in source.
    base: "/docs/",
    title: "AnalyticsTrend",
    description: docsT("en")("siteDescription"),
    // English at the root, French, Spanish, Portuguese and German beside it
    // (locales.ts).
    locales: docsLocales(),
    cleanUrls: true,
    // Deliberately off. VitePress reads each page's timestamp by shelling out to
    // git, which means the image needs a git binary and the build context needs
    // the .git directory — and .dockerignore excludes it, because shipping the
    // whole history to the Docker daemon on every build is a real cost for a
    // date. Re-enabling means adding both back, not just flipping this.
    lastUpdated: false,

    // Each page names its own inline scripts by hash in a meta policy, which
    // narrows the header Caddy sends to exactly those scripts (see
    // .vitepress/csp.ts). The header bar gets the classes it would otherwise get
    // only once running, so it does not move as the page starts (nav-bar-classes.ts).
    transformHtml: (code, _id, { pageData }) =>
        withScriptHashes(withNavBarClasses(code, pageData.frontmatter.layout === "home")),

    // The dashboard's code colours, the same in both themes (code-theme.ts).
    // A link to an article leaves this build's router (article-links.ts).
    markdown: { theme: { light: CODE_THEME, dark: CODE_THEME }, config: (md) => articleLinks(md) },

    // The website's light or dark choice, read and written under the website's
    // own key, so the two never disagree (theme-sync.ts).
    appearance: { storageKey: THEME_STORAGE_KEY },

    // Written to /docs/sitemap.xml at build time. robots.txt, which the
    // marketing site (deasil-org/analytics-trend-web) serves from the site root,
    // names this one alongside its own and the articles'.
    sitemap: {
        hostname: `${DOCS}/`,
        // Each entry names the versions of it that exist. The articles have a
        // sitemap of their own, /docs/sitemap-articles.xml, from their own build.
        transformItems: (items) => withAlternates(items, exists),
    },

    head: [
        // Landing in the reader's language, once, before anything is drawn: the
        // website's own script under the docs' prefix.
        ["script", {}, DOCS_LANDING_SCRIPT],
        // Before the pre-paint script VitePress appends.
        ["script", {}, SYNC_THEME_SCRIPT],
        // The ICO first, as on the site: search engines use no SVG, and Bing asks
        // for an ICO before anything else.
        ["link", { rel: "shortcut icon", href: "/docs/favicon.ico", sizes: "16x16 32x32 48x48" }],
        ["link", { rel: "icon", href: "/docs/favicon.svg", type: "image/svg+xml" }],
        ["link", { rel: "icon", href: "/docs/favicon.png", sizes: "32x32" }],
        ["link", { rel: "apple-touch-icon", href: "/docs/apple-touch-icon.png" }],
        // The website's two surfaces, one per theme, as its own pages declare them.
        [
            "meta",
            { name: "theme-color", content: "#ffffff", media: "(prefers-color-scheme: light)" },
        ],
        [
            "meta",
            { name: "theme-color", content: "#111214", media: "(prefers-color-scheme: dark)" },
        ],

        ["meta", { property: "og:site_name", content: "AnalyticsTrend" }],
        // The image itself is per page, below: an article shows its own cover.
        ["meta", { name: "twitter:card", content: "summary_large_image" }],
    ],

    // Known only once the bundle is built, with its hashed file names.
    transformHead: ({ assets }) => fontPreloads(assets),

    // og:url and the canonical have to name the page being rendered, so they are
    // written per page here rather than as fixed values in `head` above.
    transformPageData(pageData) {
        const path = pageData.relativePath.replace(/((^|\/)index)?\.md$/, "$2");
        const url = `${DOCS}/${path}`;

        pageData.frontmatter.head ??= [];

        // `||` rather than `??`: a page with `layout: home` has an empty string for
        // its title, not undefined, and `??` would happily publish the empty one as
        // the social card's headline.
        const title = pageData.frontmatter.title || pageData.title || "AnalyticsTrend";
        const locale = localeOfPath(pageData.relativePath);
        const t = docsT(locale);
        const description =
            pageData.frontmatter.description || pageData.description || t("siteDescription");

        pageData.frontmatter.head.push(
            ["link", { rel: "canonical", href: url }],
            ["meta", { property: "og:url", content: url }],
            ["meta", { property: "og:title", content: title }],
            ["meta", { property: "og:description", content: description }],
            ["meta", { name: "twitter:title", content: title }],
            ["meta", { name: "twitter:description", content: description }],
            // The versions in other languages, and this one's (seo.ts).
            ...localeHead(pageData.relativePath, exists),
        );

        (pageData.frontmatter.head as HeadConfig[]).push(
            ["meta", { property: "og:type", content: "website" }],
            ...shareImage(ogImage(locale), t("shareImageAlt")),
        );
    },

    themeConfig: {
        // The dashboard's mark beside the name, as in its header. Decorative: the
        // name beside it says what it is. Sized in the markup, so the name does
        // not move right when the image arrives.
        logo: { src: "/favicon.svg", alt: "", width: 32, height: 32 },
        // The website's home page, not the docs', since the logo is the website's
        // A target, so VitePress's router, which takes
        // every same-origin link without one as a docs page, leaves it to the
        // browser. A local copy links its local site, as the header's buttons do.
        logoLink: { link: `${process.env.VITE_SITE_URL ?? SITE}/`, target: "_self" },

        // The top bar and sidebars, built per language in locales.ts; these are
        // English's, at the root.
        nav: topNav("en"),
        sidebar: sidebars("en"),

        // Each language's own search box and results (locales.ts).
        search: {
            provider: "local",
            options: {
                locales: Object.fromEntries(
                    (["fr", "es", "pt", "de"] as const).map((locale) => [
                        locale,
                        { translations: searchWords(locale) },
                    ]),
                ),
            },
        },
        // The footer is the theme's own, in a layout slot (theme/SiteFooter.vue):
        // VitePress's hides itself on every page with a sidebar.
        docFooter: { prev: "Previous", next: "Next" },
    },
});
