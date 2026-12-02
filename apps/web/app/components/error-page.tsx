import { LinkButton } from "deasil-components";
import type { ReactNode } from "react";
import { useLocalePath, useT, type MessageKey } from "../i18n/react.tsx";
import { SITE_NAME } from "../lib/seo.ts";
import { isSelfHosted, useSite } from "../lib/site.tsx";
import { BrandLogo, PoweredBy } from "./brand-logo.tsx";
import { LanguageSelect } from "./language-select.tsx";
import { MarketingShell } from "./marketing-shell.tsx";
import { ThemeToggle } from "./theme-toggle.tsx";
import "./auth-shell.css";
import "../styles/site-pages.css";

// The site's 404 and error pages, in the docs' 404 layout (VitePress's
// NotFound) as the redesign draws it (site-06): the code, a title, a short
// divider, one line, and the way home, so a wrong address reads the same on
// both halves of the site.

// The docs' own line, word for word, so both 404s say the same thing.
function wordsFor(status: number): { title: MessageKey<"common">; line: MessageKey<"common"> } {
    if (status === 404) return { title: "notFoundTitle", line: "notFoundLine" };
    if (status === 403) return { title: "forbiddenTitle", line: "forbiddenLine" };
    // The demo when too many screens are asked for at once (demo-door.server.ts).
    if (status === 503 || status === 429) return { title: "busyTitle", line: "busyLine" };
    return { title: "errorTitle", line: "errorLine" };
}

// A self-hosted copy is its host's: its error pages carry the copy's own logo
// and "Powered by AnalyticsTrend", never analyticstrend.com's menu, Deasil's
// name or address, as the sign-in screens do (auth-shell.tsx).
function SelfHostedFrame({ children }: { children: ReactNode }) {
    const localePath = useLocalePath();
    return (
        <div className="auth-shell">
            <header className="auth-bar">
                <a className="brand" href={localePath("/")}>
                    <BrandLogo size={32} />
                </a>
                <div className="auth-header-actions">
                    <ThemeToggle variant="icon" />
                    <LanguageSelect />
                </div>
            </header>
            <main id="content">{children}</main>
            <footer className="auth-foot">
                <PoweredBy />
            </footer>
        </div>
    );
}

export function ErrorPage({ status }: { status: number }) {
    const t = useT("common");
    const localePath = useLocalePath();
    const words = wordsFor(status);
    const title = t(words.title);
    const line = t(words.line);
    const Frame = isSelfHosted(useSite()) ? SelfHostedFrame : MarketingShell;
    return (
        <Frame>
            {/* Hoisted into <head> by React: an error page has no route meta of its
          own, and no wrong address should ever be indexed. */}
            <title>{`${title} — ${SITE_NAME}`}</title>
            <meta name="robots" content="noindex, nofollow" />
            <section className="site-error">
                {/* Soft circles behind the code, drawn by CSS and hidden from
            assistive technology: decoration only. */}
                <div className="site-error-art" aria-hidden="true" />
                <p className="site-error-code">{status}</p>
                <h1 className="site-error-title">{title}</h1>
                <div className="site-error-divider" aria-hidden="true" />
                <blockquote className="site-error-line">{line}</blockquote>
                <LinkButton variant="outlined" className="site-error-home" href={localePath("/")}>
                    {t("takeMeHome")}
                </LinkButton>
            </section>
        </Frame>
    );
}
