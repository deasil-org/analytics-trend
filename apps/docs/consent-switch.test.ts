import { describe, expect, it } from "vitest";
import type { DocsLocale } from "./.vitepress/i18n/index.ts";
import { hasHeading, LOCALES, readPage, says } from "./docs-pages.ts";

// The switch is public API from 0.5.0, and the docs are where developers learn
// it exists.
const RETURNS: Record<DocsLocale, string> = {
    en: "Returns",
    fr: "Renvoie",
    es: "Devuelve",
    pt: "Devolve",
    de: "Gibt",
};

describe.each(LOCALES)("the extension's own consent switch, in %s", (locale) => {
    it("is in the SDK reference", () => {
        const reference = readPage(locale, "reference/extension-sdk.md");
        expect(reference).toContain("| `consent` |");
        expect(hasHeading(reference, "your-own-consent-switch")).toBe(true);
        expect(reference).toContain("consentChanged()");
        expect(reference).toMatch(
            says(`${RETURNS[locale]} \`{ track, flush, enabled, consentChanged }\``),
        );
    });

    it("is in the Chrome guide", () => {
        const guide = readPage(locale, "guide/install-chrome.md");
        expect(hasHeading(guide, "your-own-opt-in-switch")).toBe(true);
        expect(guide).toContain("consent:");
        expect(guide).toContain("consentChanged()");
    });
});
