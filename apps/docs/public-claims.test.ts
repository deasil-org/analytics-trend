import { describe, expect, it } from "vitest";
import type { DocsLocale } from "./.vitepress/i18n/index.ts";
import { LOCALES, pagesOf, readPage, says } from "./docs-pages.ts";

// Public claims that changed when sign-up opened, held to it in every page of
// the docs rather than only the ones the change happened to touch (privacy
// checklist item 7; review I6, M7, M8, M9), in every language. The product is
// out of beta: no page calls it a beta, closed or open.
// Articles make public claims too.
const WORDING: Record<
    DocsLocale,
    {
        inBeta: RegExp;
        notAScriptTag: RegExp;
        integrityHash: string;
        afterLoading: RegExp;
        countsAsConfirming: RegExp;
        confirmationEmail: string;
        twoMore: string;
    }
> = {
    en: {
        inBeta: /(closed|open) beta/i,
        notAScriptTag: /not a script tag/,
        integrityHash: "integrity hash",
        afterLoading: /after it has finished loading/,
        countsAsConfirming: /counts as confirm/,
        confirmationEmail: "confirmation email",
        twoMore: "two more",
    },
    fr: {
        inBeta: /bêta (fermée|ouverte)/i,
        notAScriptTag: /pas une balise script/,
        integrityHash: "d’intégrité",
        afterLoading: /(fini|terminé) de (se )?charger/,
        countsAsConfirming: /vaut confirmation/,
        confirmationEmail: "e-mail de confirmation",
        twoMore: "deux de plus",
    },
    es: {
        inBeta: /beta (cerrada|abierta)/i,
        notAScriptTag: /no una etiqueta script/,
        integrityHash: "hash de integridad",
        afterLoading: /terminado de cargar/,
        countsAsConfirming: /cuenta como confirma/,
        confirmationEmail: "correo de confirmación",
        twoMore: "dos más",
    },
    pt: {
        inBeta: /beta (fechada|aberta)/i,
        notAScriptTag: /não uma tag script/,
        integrityHash: "hash de integridade",
        afterLoading: /terminado de carregar/,
        countsAsConfirming: /conta como confirma/,
        confirmationEmail: "e-mail de confirmação",
        twoMore: "mais dois",
    },
    de: {
        inBeta: /(geschlossene|offene)n? Beta/i,
        notAScriptTag: /kein Script-Tag/,
        integrityHash: "Integritäts-Hash",
        afterLoading: /fertig geladen/,
        countsAsConfirming: /gilt als Bestätigung/,
        confirmationEmail: "Bestätigungs-E-Mail",
        twoMore: "zwei weitere",
    },
};

describe.each(LOCALES)("the docs' public claims, in %s", (locale) => {
    const words = WORDING[locale];

    it("call the product a beta nowhere", () => {
        for (const page of [...pagesOf(locale, "guide"), "index.md"]) {
            expect(readPage(locale, page), page).not.toMatch(words.inBeta);
        }
    });

    it("scope 'no remote code' to extensions on the docs home, now that websites have a script tag", () => {
        const home = readPage(locale, "index.md");
        expect(home).not.toMatch(words.notAScriptTag);
        expect(home).toMatch(says(words.integrityHash));
    });

    // A classic script inserted later, as a tag manager does, still has
    // document.currentScript; only a module does not.
    it("give the right reason the script tag can fail to start", () => {
        expect(readPage(locale, "reference/web-sdk.md")).not.toMatch(words.afterLoading);
    });

    // The inviter sees the invitation link too, so joining by it no longer
    // confirms an address; a confirmation email follows (review I5).
    it("do not say that joining by invitation confirms the address", () => {
        for (const page of ["guide/accounts.md", "guide/members-and-roles.md"]) {
            expect(readPage(locale, page), page).not.toMatch(words.countsAsConfirming);
        }
        expect(readPage(locale, "guide/members-and-roles.md")).toMatch(
            says(words.confirmationEmail),
        );
    });

    it("count the signup's own confirmation link among the three a day", () => {
        expect(readPage(locale, "guide/accounts.md")).toMatch(says(words.twoMore));
    });
});
