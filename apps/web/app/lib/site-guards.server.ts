import type { SiteInfo } from "./site.tsx";
import { loadSite } from "./site.server.ts";

// What loaders ask about the site. Apart from site.server.ts so that a test
// that mocks loadSite reaches these too.

/** The site, or a 503 while the API has never answered: every deploy has a few such seconds, and a page drawn for a guessed edition would be wrong on one of them. */
export async function requireSite(): Promise<SiteInfo> {
    const site = await loadSite();
    if (!site)
        throw new Response("Starting. Try again in a moment.", {
            status: 503,
            headers: { "retry-after": "5" },
        });
    return site;
}

/** For a page only analyticstrend.com has (billing, plans, invite codes): a 404 anywhere else, before anything is asked of the API. */
export async function hostedOnly(): Promise<void> {
    if ((await requireSite()).edition !== "hosted")
        throw new Response("Not found", { status: 404 });
}

/** For the demo's pages: a 404 unless this copy runs it (DEMO=on). */
export async function demoOnly(): Promise<void> {
    if (!(await requireSite()).demo) throw new Response("Not found", { status: 404 });
}
