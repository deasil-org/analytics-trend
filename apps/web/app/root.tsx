import { isbot } from "isbot";
import { brandStyle, SAFE_SITE, SiteProvider } from "./lib/site.tsx";
import { PluginsProvider } from "./lib/plugins.tsx";
import { webPlugins } from "./plugins.ts";
import { requireSite } from "./lib/site-guards.server.ts";
import { I18nProvider } from "react-aria-components";
import { useEffect, useMemo } from "react";
import {
    isRouteErrorResponse,
    Links,
    Meta,
    Outlet,
    Scripts,
    ScrollRestoration,
    useLoaderData,
    useMatches,
    useRouteError,
    useLocation,
    useRouteLoaderData,
    type ShouldRevalidateFunctionArgs,
} from "react-router";
import { ErrorPage } from "./components/error-page.tsx";
import { LANDING_SCRIPT } from "./i18n/landing.ts";
import { DEFAULT_LOCALE, pagePath, splitLocale } from "./i18n/locales.ts";
import { languageSource } from "./i18n/page-locale.ts";
import { pageLocale } from "./i18n/page-locale.server.ts";
import { hasAlternates, isDemoPath } from "./i18n/public-routes.ts";
import type { Namespace } from "./i18n/catalog.ts";
import { loadMessages } from "./i18n/messages.server.ts";
import { MessagesProvider, mergeMessages } from "./i18n/react.tsx";
import englishCommon from "./i18n/messages/en/common.ts";
import { DEMO_PASS_SCRIPT, installDemoPass } from "./lib/demo-pass.ts";
import { useJustDone } from "./lib/just-done.ts";
import { useOutboundLinks, usePageViews, useTrackEvent } from "./lib/page-views.ts";
import { useNonce } from "./lib/nonce.tsx";
import { THEME_SCRIPT } from "./lib/theme.ts";
// Bundled with the app rather than fetched from a font host, which would hand
// every visitor's address to that host on every page.
import "@fontsource/plus-jakarta-sans/400.css";
import "@fontsource/plus-jakarta-sans/500.css";
import "@fontsource/plus-jakarta-sans/600.css";
import "@fontsource/plus-jakarta-sans/700.css";
import "@fontsource/ibm-plex-mono/400.css";
import "@fontsource/ibm-plex-mono/500.css";
// What the page is drawn in until those arrive, sized to them so the swap
// moves nothing (font-fallbacks.css).
import "./styles/font-fallbacks.css";
// The component library the screens are moving to: its structure, then
// AnalyticsTrend's theme, which carries the same values as styles/tokens.css.
// Both are in cascade layers, so every rule of ours below outranks them; the
// rules of ours that style a bare element step aside for what the library
// draws (styles/legacy-containment.ts). The fonts are the ones above.
import "deasil-components/base.css";
import "deasil-components/themes/analyticstrend.css";
import "./styles/base.css";
import "./styles/library.css";
import "./styles/app.css";
// The same files the stylesheets above name, so Vite gives them the same URLs.
import jakarta400 from "@fontsource/plus-jakarta-sans/files/plus-jakarta-sans-latin-400-normal.woff2?url";
import jakarta500 from "@fontsource/plus-jakarta-sans/files/plus-jakarta-sans-latin-500-normal.woff2?url";
import jakarta600 from "@fontsource/plus-jakarta-sans/files/plus-jakarta-sans-latin-600-normal.woff2?url";
import jakarta700 from "@fontsource/plus-jakarta-sans/files/plus-jakarta-sans-latin-700-normal.woff2?url";

// The interface face at each weight every page sets text in, asked for with
// the stylesheet rather than once the first text is laid out, so on most
// connections it is there before the first paint and nothing is redrawn.
// Only the Latin files, which is what the pages are written in; anonymous, as
// the stylesheet's own request is, or each would be fetched twice.
export function links() {
    return [jakarta400, jakarta500, jakarta600, jakarta700].map((href) => ({
        rel: "preload",
        href,
        as: "font",
        type: "font/woff2",
        crossOrigin: "anonymous" as const,
    }));
}

// The page's language, from its address or, on the dashboard, the signed-in
// login, and the strings every page shares in it.
// Only that language's: a page is never sent the other four. Whether the
// request is a crawler's is decided here too, so the landing script is never
// served to one.
// The pages emails link to read their own catalog, which their loaders, whose
// data is the page's state, leave to the root.
const EMAIL_PAGES = /^\/(confirm-email|unsubscribe|invitations)(\/|$)/;

export async function loader({ request }: { request: Request }) {
    const { locale, source } = await pageLocale(request);
    const userAgent = request.headers.get("user-agent");
    // Every page that is not a public one is a dashboard screen (the demo's and
    // the operator's included), and all of them share the dashboard's frame.
    // A project's screens add the reports' and the analyses' words (the goal
    // picker and goal trend are on most of them).
    const path = splitLocale(pagePath(request.url)).path;
    const site = await requireSite();
    const shared: Namespace[] = hasAlternates(path)
        ? ["common", ...(EMAIL_PAGES.test(path) ? (["links"] as const) : [])]
        : [
              "common",
              "dashboard",
              ...(isDemoPath(path) ? (["reports", "analyses"] as const) : []),
              ...(path === "/projects" || path.startsWith("/projects/")
                  ? (["projects"] as const)
                  : []),
              ...(/^\/accounts?(\/|$)/.test(path) ? (["account"] as const) : []),
          ];
    return {
        locale,
        source,
        bot: Boolean(userAgent && isbot(userAgent)),
        messages: loadMessages(locale, shared),
        site,
    };
}

// The root's data stays put between pages, which is right until a link
// crosses into another language, or between a page whose address gives its
// language and one whose login does: then the shared strings must be that
// page's.
export function shouldRevalidate({
    currentUrl,
    nextUrl,
    defaultShouldRevalidate,
}: ShouldRevalidateFunctionArgs) {
    return (
        splitLocale(currentUrl.pathname).locale !== splitLocale(nextUrl.pathname).locale ||
        languageSource(currentUrl.pathname) !== languageSource(nextUrl.pathname) ||
        defaultShouldRevalidate
    );
}

export function Layout({ children }: { children: React.ReactNode }) {
    // Every inline script carries the request's nonce, or the Content Security
    // Policy stops it.
    const nonce = useNonce();
    const root = useRouteLoaderData<typeof loader>("root");
    const brand = root?.site ? brandStyle(root.site) : "";
    const { pathname } = useLocation();
    // Only where it can do something: an English page that has translations,
    // or an English demo screen nobody is signed in to, for a browser. A
    // crawler is never moved between languages.
    const path = splitLocale(pathname).path;
    const landing =
        root?.locale === DEFAULT_LOCALE &&
        !root.bot &&
        (hasAlternates(path) || (root.source === "url" && isDemoPath(path)));
    // Gives the demo's pass to the links followed from this page and, inside
    // the demo, to the data its screens ask for (lib/demo-pass.ts).
    useEffect(() => installDemoPass(), []);
    return (
        <html lang={root?.locale ?? DEFAULT_LOCALE}>
            <head>
                <meta charSet="utf-8" />
                <meta name="viewport" content="width=device-width, initial-scale=1" />
                {/* Where React Aria finds the nonce for the <style> elements it adds
            at runtime, which the Content Security Policy otherwise refuses. */}
                <meta property="csp-nonce" nonce={nonce} />
                {/* Before every other script: the demo's pass is taken out of the
            address and kept, before anything reads the address (the script
            below, React Router, our own analytics). See lib/demo-pass.ts. */}
                <script nonce={nonce} dangerouslySetInnerHTML={{ __html: DEMO_PASS_SCRIPT }} />
                {/* Next, before the first paint: a visitor about to be moved to their
            language should not see the English page first. */}
                {landing ? (
                    <script nonce={nonce} dangerouslySetInnerHTML={{ __html: LANDING_SCRIPT }} />
                ) : null}
                {/* Before Meta and Links on purpose: this has to run before the first
            paint, or an SSR page renders light and then snaps to dark. */}
                <script nonce={nonce} dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
                {/* Every size something asks for. Browsers take the SVG; search
            engines show an icon beside each result and use neither SVG nor
            anything smaller than 48px, and Bing asks for /favicon.ico first,
            so that and a 192px PNG are named too. */}
                <link rel="shortcut icon" href="/favicon.ico" sizes="16x16 32x32 48x48" />
                <link rel="icon" href="/favicon.svg" type="image/svg+xml" />
                <link rel="icon" href="/favicon.png" sizes="32x32" />
                <link rel="icon" href="/icon-192.png" sizes="192x192" type="image/png" />
                <link rel="apple-touch-icon" href="/apple-touch-icon.png" />
                <link rel="manifest" href="/site.webmanifest" />
                {/* Two values, because the browser chrome this tints is a different
            colour in each theme and a single one is wrong in one of them. */}
                <meta name="theme-color" content="#ffffff" media="(prefers-color-scheme: light)" />
                <meta name="theme-color" content="#111214" media="(prefers-color-scheme: dark)" />

                <Meta />
                <Links />
                {/* After the stylesheet, so a self-hosted copy's own colours win (lib/site.tsx). */}
                {brand ? <style nonce={nonce} dangerouslySetInnerHTML={{ __html: brand }} /> : null}
            </head>
            <body>
                <SiteProvider site={root?.site ?? SAFE_SITE}>
                    <PluginsProvider plugins={webPlugins}>{children}</PluginsProvider>
                </SiteProvider>
                <ScrollRestoration nonce={nonce} />
                <Scripts nonce={nonce} />
            </body>
        </html>
    );
}

// Any route's error, and every address no route answers (routes/not-found.tsx):
// the status a loader threw, or a 500 for anything that was not a response.
export function ErrorBoundary() {
    const error = useRouteError();
    const root = useRouteLoaderData<typeof loader>("root");
    return (
        // The English shared strings as a last resort, for an error page drawn when
        // the root loader itself failed and sent none: a page in English beats a
        // page that cannot render at all.
        <MessagesProvider
            locale={root?.locale ?? DEFAULT_LOCALE}
            messages={root?.messages ?? { common: englishCommon }}
            source={root?.source}
        >
            <ErrorPage status={isRouteErrorResponse(error) ? error.status : 500} />
        </MessagesProvider>
    );
}

export default function App() {
    usePageViews();
    const track = useTrackEvent();
    useJustDone(track);
    useOutboundLinks(track);
    const { locale, source } = useLoaderData<typeof loader>();
    const matches = useMatches();
    const messages = useMemo(() => mergeMessages(matches), [matches]);
    // React Aria's own words (a date picker's, its announcements) and its
    // formatting follow the page's language too.
    return (
        <MessagesProvider locale={locale} messages={messages} source={source}>
            <I18nProvider locale={locale}>
                <Outlet />
            </I18nProvider>
        </MessagesProvider>
    );
}
