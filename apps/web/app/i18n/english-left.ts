import { SAME_AS_ENGLISH, type Namespace } from "./catalog.ts";
import type { Locale } from "./locales.ts";
import { allMessages } from "./messages.server.ts";

/**
 * The English sentences and labels from these namespaces that a rendered
 * screen still shows, for the screens' language tests:
 * each text node, aria-label and title is checked on its own, because
 * textContent runs neighbours together. A value with a placeholder or tag is a
 * pattern, not text that could appear as it is, so only whole strings count,
 * and one that is rightly the same in the language is left out.
 */
export function englishLeft(
    container: HTMLElement,
    locale: Locale,
    namespaces: Namespace[],
): string[] {
    const english = allMessages("en") as Record<string, Record<string, unknown>>;
    const candidates = namespaces.flatMap((ns) =>
        Object.entries(english[ns] ?? {})
            .filter(
                ([key, value]) =>
                    typeof value === "string" &&
                    !/[{<]/.test(value) &&
                    !SAME_AS_ENGLISH[`${ns}.${key}`]?.includes(locale),
            )
            .map(([, value]) => value as string),
    );
    const walker = document.createTreeWalker(container, NodeFilter.SHOW_TEXT);
    const texts: string[] = [];
    // Code samples are code, written as their language writes it.
    while (walker.nextNode())
        if (!walker.currentNode.parentElement?.closest("pre, code"))
            texts.push(walker.currentNode.nodeValue ?? "");
    for (const element of container.querySelectorAll("[aria-label], [title]")) {
        texts.push(element.getAttribute("aria-label") ?? "", element.getAttribute("title") ?? "");
    }
    return [
        ...new Set(
            candidates.filter((value) => {
                // An identifier such as page_view is one word, not "page" and "view",
                // and so is a compound such as German's Single-Page-App.
                const word = new RegExp(
                    `(^|[^\\p{L}\\p{N}_-])${value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}([^\\p{L}\\p{N}_-]|$)`,
                    "u",
                );
                return texts.some((text) => word.test(text));
            }),
        ),
    ];
}
