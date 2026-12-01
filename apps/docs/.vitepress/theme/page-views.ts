type Router = { onAfterRouteChange?: (to: string) => unknown };

// VitePress calls this hook for the first page as well as for every
// navigation after it, so it is the only place a page view needs counting.
// Chained rather than assigned, so a hook installed before this one still
// runs.
export function countPageViews(router: Router, track: (path: string) => void): void {
    const earlier = router.onAfterRouteChange;
    router.onAfterRouteChange = async (to) => {
        await earlier?.(to);
        // The base is only there to parse a relative href; the path is all that
        // is kept.
        track(new URL(to, "https://docs.invalid").pathname);
    };
}
