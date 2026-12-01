import type { SiteInfo } from "./site.tsx";
import { apiFetch } from "./api.ts";

// The API's GET /api/site, asked at most once a minute by this server: it
// changes only when the API restarts. A failed or slow ask keeps the last
// answer. Before the first answer, as for a few seconds on every deploy while
// the API migrates and starts, the edition is unknown: null, which pages turn
// into "starting, try again" (site-guards.server.ts) rather than guess.

const REFRESH_MS = 60_000;
// A hung API must not hold up every page.
export const SITE_TIMEOUT_MS = 2_000;

let cached: { site: SiteInfo; at: number } | null = null;

export async function loadSite(
    now = Date.now(),
    timeoutMs = SITE_TIMEOUT_MS,
): Promise<SiteInfo | null> {
    if (cached && now - cached.at < REFRESH_MS) return cached.site;
    try {
        const response = await apiFetch("/api/site", { signal: AbortSignal.timeout(timeoutMs) });
        if (!response.ok) throw new Error(`GET /api/site answered ${response.status}`);
        cached = { site: (await response.json()) as SiteInfo, at: now };
    } catch {
        if (!cached) return null;
        cached = { site: cached.site, at: now };
    }
    return cached.site;
}

/** For tests: forget the last answer. */
export function resetSiteCache(): void {
    cached = null;
}
