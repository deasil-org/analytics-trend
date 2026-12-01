import { useCallback, useEffect, useRef } from "react";
import { useLocation, useMatches } from "react-router";
import { maskPath, trackEvent, trackPageView, type SiteTracker } from "./analytics.ts";
import { watchOutboundLinks } from "./outbound.ts";

function useMaskedPath(): string | null {
    const { pathname } = useLocation();
    const matches = useMatches();
    return maskPath(pathname, matches.at(-1)?.params ?? {});
}

// Installed once, from the root layout. Keyed on the URL's path rather than
// the masked one, so moving from one project to another is a page view too;
// the SDK on its own sees only the document's first load.
export function usePageViews(track: (path: string) => void = trackPageView): void {
    const { pathname } = useLocation();
    const path = useMaskedPath();
    useEffect(() => {
        if (path) track(path);
    }, [pathname, path, track]);
}

// A site event from the page it happens on, with that page's masked path.
// Nothing from the operator screen, as no page view is counted there.
export function useTrackEvent(track: typeof trackEvent = trackEvent): SiteTracker {
    const path = useMaskedPath();
    return useCallback<SiteTracker>(
        (name, ...props) => {
            if (path) track(path, name, ...props);
        },
        [path, track],
    );
}

// The tracker changes with every page; the listener is installed once and
// always sends through the current one, so the path is the page clicked on,
// masked, never the raw URL the SDK's own link events would carry.
export function useOutboundLinks(track: SiteTracker): void {
    const current = useRef(track);
    current.current = track;
    useEffect(
        () =>
            watchOutboundLinks(document, (host) =>
                current.current("outbound_link_clicked", { host }),
            ),
        [],
    );
}
