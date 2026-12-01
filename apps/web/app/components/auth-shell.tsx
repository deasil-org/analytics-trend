import { Link } from "deasil-components";
import { AuthLayout } from "deasil-components/views";
import type { ReactNode } from "react";
import { useLocalePath, useT, type MessageKey } from "../i18n/react.tsx";
import { BrandLogo, PoweredBy } from "./brand-logo.tsx";
import { isSelfHosted, useSite } from "../lib/site.tsx";
import { LanguageSelect } from "./language-select.tsx";
import { ThemeToggle } from "./theme-toggle.tsx";
import "../styles/site-pages.css";
import "./auth-shell.css";

// The frame of the sign-up, sign-in and other account screens: a
// header with only the logo, the theme and the one other way in, the screen's
// card, and a footer with the two documents signing up accepts. There is one
// thing to do on these screens, so the marketing navigation stays away. Drawn
// by the component library's AuthLayout.

export type AuthAlt = { href: string; label: string };

export function AuthShell({
    title,
    children,
    after,
    aside,
    alt = null,
}: {
    title: ReactNode;
    /** The card: the form, or the words that stand in for it. */
    children: ReactNode;
    /** At the card's foot: the other ways on, such as "Already have an account?". */
    after?: ReactNode;
    /** Beside the card, from a laptop's width up: AuthReassurance, on the screens that ask for a password. */
    aside?: ReactNode;
    /** The header's one link, to the screen someone may have meant instead. */
    alt?: AuthAlt | null;
}) {
    const t = useT("common");
    const localePath = useLocalePath();
    const site = useSite();
    const selfHosted = isSelfHosted(site);
    const legal = selfHosted
        ? site.terms
        : { terms: localePath("/terms"), privacy: localePath("/privacy") };
    return (
        <AuthLayout
            className="auth-shell"
            logo={
                <div className="auth-bar">
                    <a className="brand" href={localePath("/")}>
                        <BrandLogo size={32} />
                    </a>
                    <div className="auth-header-actions">
                        <ThemeToggle variant="icon" />
                        <LanguageSelect />
                        {alt ? (
                            <Link className="auth-header-link" tone="neutral" href={alt.href}>
                                {alt.label}
                            </Link>
                        ) : null}
                    </div>
                </div>
            }
            title={title}
            aside={aside}
            footer={
                <div className="auth-foot">
                    {/* A self-hosted copy is not Deasil's to sign, and its terms are its host's, if it set any. */}
                    {selfHosted ? (
                        <PoweredBy />
                    ) : (
                        <p>
                            © {new Date().getFullYear()}{" "}
                            <Link tone="neutral" href="https://deasil.dev">
                                Deasil
                            </Link>
                        </p>
                    )}
                    {legal ? (
                        <nav aria-label={t("legal")}>
                            <ul>
                                <li>
                                    <Link tone="neutral" href={legal.terms}>
                                        {t("terms")}
                                    </Link>
                                </li>
                                <li>
                                    <Link tone="neutral" href={legal.privacy}>
                                        {t("privacy")}
                                    </Link>
                                </li>
                            </ul>
                        </nav>
                    ) : null}
                </div>
            }
        >
            {children}
            {after ? <div className="auth-after">{after}</div> : null}
        </AuthLayout>
    );
}

// The claims are the home page's own (routes/home.tsx), and the trial line is
// the pricing page's, so these screens promise nothing the rest of the site
// does not.
const CLAIMS: {
    icon: "cookie" | "fingerprint" | "shield";
    title: MessageKey<"common">;
    text: MessageKey<"common">;
}[] = [
    { icon: "cookie", title: "claimNoCookies", text: "claimNoCookiesText" },
    { icon: "fingerprint", title: "claimNoFingerprinting", text: "claimNoFingerprintingText" },
    { icon: "shield", title: "claimNoIp", text: "claimNoIpText" },
];

export function AuthReassurance({ trial = false }: { trial?: boolean }) {
    const t = useT("common");
    return (
        // A region inside the layout's own aside, named as the promises.
        <section className="auth-reassurance" aria-label={t("promises")}>
            <ul className="auth-claims">
                {CLAIMS.map((claim) => (
                    <li key={claim.title}>
                        <span className="auth-claim-icon" aria-hidden="true">
                            <ClaimIcon name={claim.icon} />
                        </span>
                        <span>
                            <strong>{t(claim.title)}</strong>
                            <span className="auth-claim-text">{t(claim.text)}</span>
                        </span>
                    </li>
                ))}
            </ul>
            {trial ? (
                <p className="auth-trial">
                    <span className="auth-trial-icon" aria-hidden="true">
                        <ClaimIcon name="clock" />
                    </span>
                    <span>{t("trial")}</span>
                </p>
            ) : null}
        </section>
    );
}

// AnalyticsTrend's own marks, drawn on the 16px grid and stroke the icon set
// uses: each crosses out what is never collected, which no icon in the set
// draws.
function ClaimIcon({ name }: { name: "cookie" | "fingerprint" | "shield" | "clock" }) {
    return (
        <svg
            width={20}
            height={20}
            viewBox="0 0 16 16"
            fill="none"
            stroke="currentColor"
            strokeWidth={1.5}
            strokeLinecap="round"
            strokeLinejoin="round"
        >
            {name === "cookie" ? (
                <>
                    <path d="M13.9 8.6A6 6 0 1 1 7.4 2.1a2 2 0 0 0 2.4 2.4 2 2 0 0 0 2.2 2.2 2 2 0 0 0 1.9 1.9z" />
                    <path d="M5.5 7h0M8 10.5h0M5.8 10.6h0" />
                    <path d="M2 2l12 12" />
                </>
            ) : name === "fingerprint" ? (
                <>
                    <path d="M4 12.5c.6-1.2 1-2.7 1-4.5a3 3 0 0 1 5.6-1.5" />
                    <path d="M11 9.5c0 1.4-.2 2.7-.7 3.9M8 8c0 2-.4 3.8-1.2 5.2" />
                    <path d="M2.6 9.8c.3-.6.4-1.2.4-1.8a5 5 0 0 1 8-4" />
                    <path d="M2 2l12 12" />
                </>
            ) : name === "shield" ? (
                <>
                    <path d="M8 1.8l5 1.9v3.8c0 3-2.1 5.6-5 6.7-2.9-1.1-5-3.7-5-6.7V3.7z" />
                    <path d="M5.8 8.1l1.6 1.6 2.9-3.2" />
                </>
            ) : (
                <>
                    <circle cx="8" cy="8" r="6" />
                    <path d="M8 4.8V8l2.2 1.4" />
                </>
            )}
        </svg>
    );
}
