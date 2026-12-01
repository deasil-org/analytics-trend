import { describe, expect, it } from "vitest";
import { SITE_EVENTS } from "../web/app/lib/analytics.ts";
import { LOCALES, readPage, section } from "./docs-pages.ts";

// The disclosure names every event the site sends, and nothing it does not,
// in every language.
describe.each(LOCALES)("What this site measures, in %s", (locale) => {
    const measured = section(
        readPage(locale, "guide/what-is-analyticstrend.md"),
        "what-this-site-measures",
    );

    it("exists", () => {
        expect(measured).not.toBe("");
    });

    it("lists exactly the events in SITE_EVENTS", () => {
        const listed = [...measured.matchAll(/^- `([a-z0-9_]+)`/gm)].map((match) => match[1]);
        expect(listed.sort()).toEqual(Object.keys(SITE_EVENTS).sort());
    });
});
