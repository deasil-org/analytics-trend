// The docs' own events. VitePress copies code from a
// delegated click on this exact selector (its copyCode composable), so this
// listens for the same one.
const COPY_BUTTON = 'div[class*="language-"] > button.copy';

export function watchCodeCopies(doc: Document, send: () => void): () => void {
    const listener = (event: Event) => {
        if ((event.target as Element | null)?.matches?.(COPY_BUTTON)) send();
    };
    doc.addEventListener("click", listener);
    return () => doc.removeEventListener("click", listener);
}

// An article, not the list of them.
export function isArticlePath(path: string): boolean {
    return /^\/docs\/articles\/[^/]+/.test(path);
}

// Once per page view: the observer is dropped the first time the end shows.
export function observeEnd(
    el: Element,
    send: () => void,
    Observer: typeof IntersectionObserver = IntersectionObserver,
): () => void {
    // Guarded as well as disconnected, so entries already queued when the
    // end first showed cannot count it again.
    let done = false;
    const observer = new Observer((entries) => {
        if (!done && entries.some((entry) => entry.isIntersecting)) {
            done = true;
            observer.disconnect();
            send();
        }
    });
    observer.observe(el);
    return () => observer.disconnect();
}
