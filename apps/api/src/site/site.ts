import { demoOn, editionOf, type Edition } from "../edition.ts";

// What every page of the dashboard needs to know about this server, in one
// public answer (GET /api/site): which edition it is, whether the demo is on,
// who runs a self-hosted copy and under which terms, its brand, and which
// integrations it has the credentials for. The dashboard reads this and never
// the environment itself, so the two cannot disagree.

export type Palette = {
    brand: string;
    onBrand: string;
    accent: string;
    accentHover: string;
    accentText: string;
    accentSoft: string;
    accentSoftText: string;
};

export type BrandInfo = {
    logo: string | null;
    logoDark: string | null;
    light: Palette | null;
    dark: Palette | null;
};

export type SiteInfo = {
    edition: Edition;
    demo: boolean;
    // Self-hosted only: the copy's own address (APP_URL), where its SDKs send;
    // who runs it; and the terms they set.
    address: string | null;
    organisation: string | null;
    terms: { terms: string; privacy: string } | null;
    // Self-hosted only, and only what the host set; null means ours.
    brand: BrandInfo | null;
    integrations: { webflow: boolean; google: boolean };
    // What each plug-in tells the dashboard, under its name. The route adds it
    // (site/routes.ts); siteInfo itself reads only the environment.
    plugins?: Record<string, unknown>;
};

const set = (value: string | undefined) => Boolean(value?.trim());

export function siteInfo(
    env: NodeJS.ProcessEnv = process.env,
    brand: BrandInfo | null = null,
): SiteInfo {
    const edition = editionOf(env);
    const hosted = edition === "hosted";
    const terms = env.TERMS_URL?.trim();
    const privacy = env.PRIVACY_URL?.trim();
    return {
        edition,
        demo: demoOn(env),
        address: hosted ? null : env.APP_URL?.trim().replace(/\/+$/, "") || null,
        organisation: hosted ? null : env.ORGANISATION_NAME?.trim() || null,
        terms: !hosted && terms && privacy ? { terms, privacy } : null,
        brand: hosted ? null : brand,
        integrations: {
            webflow: set(env.WEBFLOW_CLIENT_ID) && set(env.WEBFLOW_CLIENT_SECRET),
            google: set(env.GOOGLE_CLIENT_ID) && set(env.GOOGLE_CLIENT_SECRET),
        },
    };
}
