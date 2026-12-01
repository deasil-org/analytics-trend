import { useLocale, useLocalePath, useT, type MessageKey } from "../i18n/react.tsx";
import { docsUrl } from "../lib/seo.ts";
import { Button, Drawer, LinkButton } from "deasil-components";
import { Icon } from "deasil-components/icons";
import { Menu as MenuIcon } from "lucide-react";
import { LanguageSelect } from "./language-select.tsx";
import { Logo } from "./logo.tsx";
import { ContactEmail } from "./contact-email.tsx";
import { ThemeToggle } from "./theme-toggle.tsx";
import "../styles/marketing.css";

type CommonKey = MessageKey<"common">;

// The marketing header's sections, in the order the redesign's screens show
// them.
// Features is the home page's own section, so it is a fragment of "/".
export type MarketingSection = "features" | "demo" | "docs" | "pricing" | "articles";

// Site links are English paths, put in the page's language by useLocalePath;
// docs links are paths under the docs, given to docsUrl.
type Target = { site: string } | { docs: string };

const NAV: { id: MarketingSection; label: CommonKey; to: Target }[] = [
    { id: "features", label: "features", to: { site: "/#features" } },
    { id: "demo", label: "liveDemo", to: { site: "/demo" } },
    { id: "docs", label: "docs", to: { docs: "" } },
    { id: "pricing", label: "pricing", to: { site: "/pricing" } },
    { id: "articles", label: "articles", to: { docs: "articles/" } },
];

// The footer's columns. Every link is a page that exists: the screens'
// columns, plus the store disclosure helper and the store-policy notes, which
// the old footer carried, kept where somebody shipping to a store looks.
const FOOTER: { heading: CommonKey; links: [label: CommonKey, to: Target][] }[] = [
    {
        heading: "product",
        links: [
            ["features", { site: "/#features" }],
            ["pricing", { site: "/pricing" }],
            ["liveDemo", { site: "/demo" }],
            ["articles", { docs: "articles/" }],
            ["storeDisclosureHelper", { site: "/tools/store-disclosure" }],
        ],
    },
    {
        heading: "developers",
        links: [
            ["docs", { docs: "" }],
            ["websiteGuide", { docs: "guide/install-web" }],
            ["extensionGuide", { docs: "guide/install-chrome" }],
            ["appGuide", { docs: "guide/install-app" }],
            ["collectorApi", { docs: "reference/collector-api" }],
            ["connectAi", { docs: "guide/connect-ai" }],
            ["storePolicyNotes", { docs: "guide/store-policy" }],
        ],
    },
    {
        // The documents a customer agrees to.
        heading: "legal",
        links: [
            ["terms", { site: "/terms" }],
            ["privacy", { site: "/privacy" }],
            ["dpa", { site: "/dpa" }],
            ["refunds", { site: "/refunds" }],
        ],
    },
];

function useHref(): (to: Target) => string {
    const locale = useLocale();
    const localePath = useLocalePath();
    return (to) => ("site" in to ? localePath(to.site) : docsUrl(to.docs, locale));
}

function SectionLinks({ current, className }: { current?: MarketingSection; className: string }) {
    const t = useT("common");
    const href = useHref();
    return (
        <nav aria-label={t("mainNav")} className={className}>
            <ul>
                {NAV.map((item) => (
                    <li key={item.id}>
                        <a
                            href={href(item.to)}
                            aria-current={item.id === current ? "page" : undefined}
                        >
                            {t(item.label)}
                        </a>
                    </li>
                ))}
            </ul>
        </nav>
    );
}

// On a phone the header keeps one row, the logo, Get started and this button
// (mobile design, site-07); the section links, the theme and language, and
// signing in open from it, rather than stacking under the logo.
function SiteMenu({ current }: { current?: MarketingSection }) {
    const t = useT("common");
    const localePath = useLocalePath();
    return (
        // A sheet from the bottom, as the phone design draws it; the library's
        // drawer brings its own Close.
        <Drawer
            title={t("menu")}
            placement="bottom"
            narrowPlacement="bottom"
            trigger={
                <Button variant="plain" className="mk-menu-button" aria-label={t("menu")}>
                    <Icon icon={MenuIcon} size="md" />
                </Button>
            }
        >
            <SectionLinks current={current} className="mk-menu-nav" />
            <div className="mk-menu-controls">
                <ThemeToggle variant="icon" />
                <LanguageSelect placement="header" />
            </div>
            <div className="mk-menu-actions">
                <LinkButton variant="outlined" href={localePath("/login")}>
                    {t("signIn")}
                </LinkButton>
                <LinkButton href={localePath("/signup")}>{t("getStarted")}</LinkButton>
            </div>
        </Drawer>
    );
}

// A separate shell from the dashboard's. The marketing pages are the only
// unauthenticated surface, so they need different navigation — docs and
// sign-up rather than project screens — and no account name, because nobody
// is signed in to name.
//
// A page either hands over plain content, which sits in the page-wide
// container as it always has, or, with `bands`, full-width sections that each
// hold their own container (the redesign's home and pricing pages), so a
// band's background runs edge to edge while its content lines up with the
// header's and nothing leaves an empty column beside it.
export function MarketingShell({
    children,
    current,
    bands = false,
}: {
    children: React.ReactNode;
    /** The header link to mark as the current page. */
    current?: MarketingSection;
    bands?: boolean;
}) {
    const t = useT("common");
    const localePath = useLocalePath();
    const href = useHref();
    return (
        <>
            <a className="skip-link" href="#content">
                {t("skipToContent")}
            </a>

            <header className="site-header mk-header">
                <div className="page mk-header-inner">
                    <a className="brand mk-brand" href={localePath("/")}>
                        <Logo wordmark />
                    </a>
                    <SectionLinks current={current} className="mk-nav" />
                    <div className="mk-header-actions">
                        <div className="mk-header-controls">
                            <ThemeToggle variant="icon" />
                            <LanguageSelect placement="header" />
                            <a className="mk-signin" href={localePath("/login")}>
                                {t("signIn")}
                            </a>
                        </div>
                        <LinkButton href={localePath("/signup")} className="mk-header-cta">
                            {t("getStarted")}
                        </LinkButton>
                        <SiteMenu current={current} />
                    </div>
                </div>
            </header>

            <main id="content" className={bands ? "mk-main mk-bands" : "mk-main"}>
                {bands ? children : <div className="page">{children}</div>}
            </main>

            <footer className="site-footer mk-footer">
                <div className="page mk-footer-inner">
                    <div className="mk-footer-brand">
                        <a className="brand mk-brand" href={localePath("/")}>
                            <Logo wordmark />
                        </a>
                        {/* Where the company and the data are is said in the Terms, the
                privacy policy and the DPA, not here: it is not a selling point
                to the US and Europe, who are as much the audience as Canada. */}
                        <p>
                            {t.rich(
                                "ownedBy",
                                {},
                                { deasil: (chunks) => <a href="https://deasil.dev">{chunks}</a> },
                            )}
                        </p>
                        <p>{t("footerClaims")}</p>
                        {/* On every page, not only the legal ones. */}
                        <p>{t.rich("writeTo", {}, { email: () => <ContactEmail /> })}</p>
                        {/* Required by the CC BY 4.0 licence on the country database the
                collector reads. If that source ever changes, this changes with
                it — see apps/api/scripts/fetch-geoip.mjs. */}
                        <p>
                            {t.rich(
                                "geolocation",
                                {},
                                { dbip: (chunks) => <a href="https://db-ip.com">{chunks}</a> },
                            )}
                        </p>
                        <p>© {new Date().getFullYear()} Deasil</p>
                        <LanguageSelect placement="footer" />
                    </div>
                    {FOOTER.map((column) => (
                        <nav
                            key={column.heading}
                            aria-label={t(column.heading)}
                            className="mk-footer-column"
                        >
                            <h2>{t(column.heading)}</h2>
                            <ul>
                                {column.links.map(([label, to]) => (
                                    <li key={label}>
                                        <a href={href(to)}>{t(label)}</a>
                                    </li>
                                ))}
                            </ul>
                        </nav>
                    ))}
                </div>
            </footer>
        </>
    );
}
