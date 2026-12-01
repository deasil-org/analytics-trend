import { useT } from "../i18n/react.tsx";
import { isSelfHosted, useSite } from "../lib/site.tsx";
import { Logo } from "./logo.tsx";

/**
 * The logo at the top of a page: ours, or a self-hosted copy's own when its
 * host set one (BRAND_LOGO, and BRAND_LOGO_DARK for dark mode), named for the
 * organisation that runs it.
 */
export function BrandLogo({ size = 24 }: { size?: number }) {
    const site = useSite();
    const logo = isSelfHosted(site) ? site.brand?.logo : null;
    if (!logo) return <Logo wordmark size={size} />;
    const alt = site.organisation ?? "";
    if (!site.brand?.logoDark)
        return <img className="brand-logo-image" src={logo} alt={alt} style={{ height: size }} />;
    // Both, one shown per theme by logo.css, so the dashboard's chosen theme
    // decides rather than the system's.
    return (
        <span className="brand-logo">
            <img
                className="brand-logo-image brand-logo-light"
                src={logo}
                alt={alt}
                style={{ height: size }}
            />
            <img
                className="brand-logo-image brand-logo-dark"
                src={site.brand.logoDark}
                alt={alt}
                style={{ height: size }}
            />
        </span>
    );
}

/** On a self-hosted copy, every page's foot links back to analyticstrend.com. */
export function PoweredBy() {
    const t = useT("common");
    if (!isSelfHosted(useSite())) return null;
    return (
        <p className="powered-by">
            {t.rich(
                "poweredBy",
                {},
                { link: (chunks) => <a href="https://analyticstrend.com">{chunks}</a> },
            )}
        </p>
    );
}
