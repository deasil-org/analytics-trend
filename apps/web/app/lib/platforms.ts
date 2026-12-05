// The site builders and tag managers a website can install AnalyticsTrend
// from, besides npm and the script tag.

export type Platform = "wordpress" | "gtm" | "webflow" | "ghost";

export const PLATFORMS: readonly Platform[] = ["wordpress", "gtm", "webflow", "ghost"];

/**
 * Whether each platform's own store lists AnalyticsTrend yet. Until it does,
 * Setup gives only the by-hand route: the plugin's zip, the template file or
 * the tag pasted into the site. Flip one to true once its store approves the
 * listing. Ghost has no store: its route is the tag in Code injection.
 * Webflow's flag no longer changes Setup, which gives only the app: Webflow
 * asks that no guide of ours have the tag pasted into a site by hand.
 */
export const LISTED: Record<Platform, boolean> = {
    wordpress: false,
    gtm: false,
    webflow: false,
    ghost: true,
};

// Names as each product writes its own.
export const PLATFORM_NAMES: Record<Platform, string> = {
    wordpress: "WordPress",
    gtm: "Google Tag Manager",
    webflow: "Webflow",
    ghost: "Ghost",
};

/** The WordPress plugin's zip is attached to each release of the integrations repository. */
export const WORDPRESS_RELEASE =
    "https://github.com/deasil-org/analytics-trend-integrations/releases/latest";

/** The Tag Manager template, for importing by hand. */
export const GTM_TEMPLATE =
    "https://github.com/deasil-org/analytics-trend-gtm/blob/main/template.tpl";
