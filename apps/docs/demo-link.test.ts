import { describe, expect, it } from "vitest";
import { LOCALES, localePrefix, readPage } from "./docs-pages.ts";

// The docs' home links to the live demo, in the reader's
// own language.
describe.each(LOCALES)("the docs home in %s", (locale) => {
    it("links to the live demo", () => {
        expect(readPage(locale, "index.md")).toContain(
            `https://analyticstrend.com${localePrefix(locale)}/demo`,
        );
    });
});
