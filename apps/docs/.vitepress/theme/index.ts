import type { Theme } from "vitepress";
import { inBrowser } from "vitepress";
// Without its fonts: the theme would otherwise preload Inter, which no page
// draws in (tokens.css sets Plus Jakarta Sans), ahead of the faces it does.
import DefaultTheme from "vitepress/theme-without-fonts";
import { h } from "vue";
import DocEyebrow from "./DocEyebrow.vue";
import HomeArticles from "./HomeArticles.vue";
import HomeSearch from "./HomeSearch.vue";
import HomeStart from "./HomeStart.vue";
import NavActions from "./NavActions.vue";
import NavDocsChip from "./NavDocsChip.vue";
import SiteFooter from "./SiteFooter.vue";

// The dashboard's module, not a copy: the docs are the same site on the same
// origin, and one module keeps one write key, one host check and one record
// of the last page for both builds.
import { trackEvent, trackPageView } from "../../../web/app/lib/analytics.ts";
import { watchOutboundLinks } from "../../../web/app/lib/outbound.ts";
import { countPageViews } from "./page-views.ts";
import { watchCodeCopies } from "./site-events.ts";
// Bundled rather than fetched from a font host, which would hand every
// reader's address to that host. The same typefaces as the
// dashboard: Plus Jakarta Sans for text, IBM Plex Mono for code.
import "@fontsource/plus-jakarta-sans/400.css";
import "@fontsource/plus-jakarta-sans/500.css";
import "@fontsource/plus-jakarta-sans/600.css";
import "@fontsource/plus-jakarta-sans/700.css";
import "@fontsource/ibm-plex-mono/400.css";
import "@fontsource/ibm-plex-mono/500.css";
// The dashboard's stand-ins for those faces while they load, sized to them
// so the swap moves nothing.
import "../../../web/app/styles/font-fallbacks.css";
import "./tokens.css";
// The redesign, as overrides of the default
// theme's own classes, after the variables they draw with.
import "./header.css";
import "./doc.css";
import "./home.css";

export default {
    extends: DefaultTheme,
    // Everything the redesign adds goes in the default theme's slots, so no
    // VitePress component is replaced: the
    // header's chip and actions, in the bar and the narrow-screen menu, and a
    // footer on every page; on the home, the search panel, the ways to start
    // and the newest articles (from their own build); above a page's heading,
    // its section.
    Layout: () =>
        h(DefaultTheme.Layout, null, {
            "nav-bar-title-after": () => h(NavDocsChip),
            "nav-bar-content-after": () => h(NavActions),
            "nav-screen-content-after": () => h(NavActions, { screen: true }),
            "layout-bottom": () => h(SiteFooter),
            "home-hero-image": () => h(HomeSearch),
            "home-features-before": () => h(HomeStart),
            "home-features-after": () => h(HomeArticles),
            "doc-before": () => h(DocEyebrow),
        }),
    enhanceApp({ router }) {
        if (!inBrowser) return;
        countPageViews(router, trackPageView);
        // Docs paths hold no ids or tokens, so the address is already the
        // masked path.
        watchCodeCopies(document, () => trackEvent(location.pathname, "docs_code_copied"));
        watchOutboundLinks(document, (host) =>
            trackEvent(location.pathname, "outbound_link_clicked", { host }),
        );
    },
} satisfies Theme;
