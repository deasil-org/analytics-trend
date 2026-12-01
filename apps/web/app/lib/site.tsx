import { createContext, useContext, type ReactNode } from "react";
import type { Palette, SiteInfo } from "../../../api/src/site/site.ts";

export type { BrandInfo, Palette, SiteInfo } from "../../../api/src/site/site.ts";

// Which AnalyticsTrend this page is part of, as the API says (GET /api/site):
// analyticstrend.com, or a self-hosted copy with its own name, terms and look.
// The root reads it on every page (site.server.ts) and hands it down here;
// nothing in the dashboard reads EDITION itself.

export const HOSTED_SITE: SiteInfo = {
    edition: "hosted",
    demo: true,
    address: null,
    organisation: null,
    terms: null,
    brand: null,
    integrations: { webflow: true, google: true },
};

// What a page is drawn as before the API has ever answered (site.server.ts):
// a self-hosted copy that offers nothing it cannot do.
export const SAFE_SITE: SiteInfo = {
    edition: "self-hosted",
    demo: false,
    address: null,
    organisation: null,
    terms: null,
    brand: null,
    integrations: { webflow: false, google: false },
};

// Outside the root, as in a page's own test, the page is analyticstrend.com.
const SiteContext = createContext<SiteInfo>(HOSTED_SITE);

export function SiteProvider({ site, children }: { site: SiteInfo; children: ReactNode }) {
    return <SiteContext.Provider value={site}>{children}</SiteContext.Provider>;
}

export function useSite(): SiteInfo {
    return useContext(SiteContext);
}

export const isSelfHosted = (site: SiteInfo) => site.edition === "self-hosted";

const VARIABLES: [keyof Palette, string][] = [
    ["brand", "--brand"],
    ["onBrand", "--on-brand"],
    ["accent", "--accent"],
    ["accentHover", "--accent-hover"],
    ["accentText", "--accent-text"],
    ["accentSoft", "--accent-soft"],
    ["accentSoftText", "--accent-soft-text"],
];

const COLOUR = /^#[0-9a-f]{6}$/i;

function declarations(palette: Palette | null): string | null {
    if (!palette || !VARIABLES.every(([key]) => COLOUR.test(palette[key]))) return null;
    return VARIABLES.map(([key, name]) => `${name}: ${palette[key]};`).join(" ");
}

/**
 * A self-hosted copy's colours over tokens.css, for a <style> after it: each
 * theme the host's colour passed in (api/src/site/brand.ts), chosen or
 * followed from the system, exactly as tokens.css chooses. Empty for our look,
 * and for anything that is not a colour.
 */
export function brandStyle(site: SiteInfo): string {
    if (!isSelfHosted(site) || !site.brand) return "";
    const light = declarations(site.brand.light);
    const dark = declarations(site.brand.dark);
    if (site.brand.light && !light) return "";
    if (site.brand.dark && !dark) return "";
    const css: string[] = [];
    if (light)
        css.push(
            `:root[data-theme="light"] { ${light} }`,
            `@media (prefers-color-scheme: light) { :root:not([data-theme]) { ${light} } }`,
        );
    if (dark)
        css.push(
            `:root[data-theme="dark"] { ${dark} }`,
            `@media (prefers-color-scheme: dark) { :root:not([data-theme]) { ${dark} } }`,
        );
    return css.join("\n");
}
