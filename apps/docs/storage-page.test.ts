import { existsSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import type { DocsLocale } from "./.vitepress/i18n/index.ts";
import { guideSidebar } from "./.vitepress/locales.ts";
import { counterpart } from "./.vitepress/translations.ts";
import { hasHeading, LOCALES, localePrefix, readPage, section } from "./docs-pages.ts";

// The page that says when to turn a website project's Storage on, and what
// turning it on asks of the site. The setting, both install-check warnings,
// every install guide and the notice email link to it, so it is in every
// language, in the sidebar, with the sections they link to.

const PAGE = "guide/storage.md";
const SECTIONS = [
    "what-storage-does",
    "leave-it-off-when",
    "turn-it-on-when",
    "what-turning-it-on-asks-of-you",
    "asking-for-consent",
    "with-storage-off",
    "switching",
];
// The sections that say what the law may ask; each ends by saying it isn't advice.
const ADVISED = SECTIONS.slice(3);

const NOT_ADVICE: Record<DocsLocale, string> = {
    en: "This isn't legal advice: ask someone who knows the law where your visitors are.",
    fr: "Ceci n’est pas un conseil juridique : demandez à quelqu’un qui connaît le droit là où se trouvent vos visiteurs.",
    es: "Esto no es asesoramiento legal: pregunta a alguien que conozca la ley donde están tus visitantes.",
    pt: "Isto não é aconselhamento jurídico: pergunte a alguém que conheça a lei onde estão os seus visitantes.",
    de: "Dies ist keine Rechtsberatung: Fragen Sie jemanden, der das Recht am Ort Ihrer Besucher kennt.",
};

describe("the storage page is in the sidebar and in all five languages", () => {
    for (const locale of LOCALES) {
        describe(locale, () => {
            it("is in the guide's sidebar, after the install guides", () => {
                const links = guideSidebar(locale).flatMap((group) =>
                    (group.items ?? []).map((item) => item.link),
                );
                const prefix = localePrefix(locale);
                const at = links.indexOf(`${prefix}/guide/storage`);
                expect(at).toBeGreaterThan(links.indexOf(`${prefix}/guide/install-ghost`));
            });

            it("exists, with every section the links point to", () => {
                expect(existsSync(path.join(import.meta.dirname, counterpart(PAGE, locale)))).toBe(
                    true,
                );
                const page = readPage(locale, PAGE);
                for (const id of SECTIONS) expect(hasHeading(page, id), id).toBe(true);
            });

            it("names the one key stored, and the options that turn it on", () => {
                const page = readPage(locale, PAGE);
                expect(section(page, "what-turning-it-on-asks-of-you")).toContain(
                    "`analyticstrend.anonymousId`",
                );
                expect(page).toContain('data-storage="on"');
                expect(page).toContain('storage: "on"');
                expect(page).toContain("0.10.0");
            });

            it("asks for consent from the script tag and from init", () => {
                const consent = section(readPage(locale, PAGE), "asking-for-consent");
                expect(consent).toContain('dataset.storage = "on"');
                expect(consent).toContain('storage: agreed ? "on" : "off"');
            });

            it("ends each section about the law by saying it isn't legal advice", () => {
                const page = readPage(locale, PAGE);
                for (const id of ADVISED)
                    expect(section(page, id).trim().endsWith(NOT_ADVICE[locale]), id).toBe(true);
            });
        });
    }
});
