import type { MessageKey, Translator } from "../i18n/react.tsx";
import { chosenKey } from "./goals.ts";

// Funnels as the API shows them, and what their
// form sends. Shared by the Funnels page and the pages that add and change one.

export type Funnel = { id: string; name: string; goalIds: string[]; window: string };

/** How long after the first step the others still count, and the words for each. */
export const WINDOWS: [value: string, words: MessageKey<"analyses">][] = [
    ["1h", "window1h"],
    ["1d", "window1d"],
    ["7d", "window7d"],
];

export const windowWords = (window: string, ta: Translator<"analyses">) => {
    const words = WINDOWS.find(([value]) => value === window)?.[1];
    return words ? ta(words) : window;
};

/** A funnel as the API takes it, from its form. */
export function funnelBody(form: FormData) {
    return {
        name: String(form.get("name") ?? "").trim(),
        window: String(form.get("window") ?? ""),
        // In the order chosen, the steps left empty left out.
        goalIds: form
            .getAll("step")
            .map(chosenKey)
            .filter((id) => id !== ""),
    };
}

/** A list page's address without one of its choices, such as the funnel a delete has just removed. */
export function withoutParam(search: string, name: string): string {
    const params = new URLSearchParams(search);
    params.delete(name);
    const query = params.toString();
    return query ? `?${query}` : "";
}

/** A list page's address with one of its choices set, such as the funnel that was just saved. */
export function withParam(search: string, name: string, value: string): string {
    const params = new URLSearchParams(search);
    params.set(name, value);
    return `?${params.toString()}`;
}
