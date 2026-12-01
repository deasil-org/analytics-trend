// Where a link off this site may lead, as an outbound_link_clicked event names
// it. A fixed list, so a property never holds a hostname nobody wrote down;
// every other site is "other".
export const OUTBOUND_HOSTS = [
    "github.com",
    "www.npmjs.com",
    "cdn.jsdelivr.net",
    "www.jsdelivr.com",
    "db-ip.com",
    "developer.chrome.com",
    "developer.mozilla.org",
    "chromewebstore.google.com",
    "addons.mozilla.org",
] as const;

export type OutboundHost = (typeof OUTBOUND_HOSTS)[number] | "other";

/** The site a link leads to, or null when it stays on this one or is not a web link. */
export function outboundHost(href: string, pageHost: string): OutboundHost | null {
    let url: URL;
    try {
        url = new URL(href, `https://${pageHost}/`);
    } catch {
        return null;
    }
    if (url.protocol !== "http:" && url.protocol !== "https:") return null;
    if (url.hostname === pageHost) return null;
    return (OUTBOUND_HOSTS as readonly string[]).includes(url.hostname)
        ? (url.hostname as OutboundHost)
        : "other";
}

// In the capture phase, as the SDK's own link events are, so a handler that
// stops a click still has it counted; a middle click opens a tab and counts
// too. The click itself is never delayed or stopped. Free of React, so the
// docs install the same watcher.
export function watchOutboundLinks(doc: Document, send: (host: OutboundHost) => void): () => void {
    const listener = (event: MouseEvent) => {
        if (event.type === "auxclick" && event.button !== 1) return;
        const link = (event.target as Element | null)?.closest?.("a[href]");
        const host = link
            ? outboundHost(link.getAttribute("href") ?? "", doc.location.hostname)
            : null;
        if (host) send(host);
    };
    doc.addEventListener("click", listener, true);
    doc.addEventListener("auxclick", listener, true);
    return () => {
        doc.removeEventListener("click", listener, true);
        doc.removeEventListener("auxclick", listener, true);
    };
}
