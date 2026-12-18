import { describe, expect, it } from "vitest";
import { TRIAL_MEMBER_LIMIT } from "./hosted-plans.ts";
import type { DocsLocale } from "./.vitepress/i18n/index.ts";
import { LOCALES, readPage, says } from "./docs-pages.ts";

// The trial's team size is stated on the docs' members page, which people
// read before they invite anyone. It is held to the number the API enforces, so the limit
// cannot change without the words changing with it.
const PEOPLE: Record<DocsLocale, string> = {
    en: "people",
    fr: "personnes",
    es: "personas",
    pt: "pessoas",
    de: "Personen",
};

describe.each(LOCALES)("the trial's team size in %s", (locale) => {
    it("is stated on the members page of the docs", () => {
        expect(readPage(locale, "guide/members-and-roles.md")).toMatch(
            says(`${TRIAL_MEMBER_LIMIT} ${PEOPLE[locale]}`),
        );
    });
});
