import { EVENT_NAME_PATTERN, LIMITS } from "@analyticstrend/event-schema";
import { describe, expect, it } from "vitest";
import type { DocsLocale } from "./.vitepress/i18n/index.ts";
import { LOCALES, plain, readPage, says } from "./docs-pages.ts";

// The limits page claims the documented numbers cannot drift from the enforced
// ones. This is what makes that true rather than a promise. Documentation
// drift is not a cosmetic problem here: a developer who trusts a stale number
// builds against a cap that rejects them, and the failure arrives as data
// silently missing rather than as an error they can read. Every language
// states the same numbers, written as that language writes them.
const WORDING: Record<
    DocsLocale,
    {
        bytes: string;
        characters: string;
        eitherSide: string;
        capturedValue: string;
        capturedPath: string;
        distinctNames: string;
    }
> = {
    en: {
        bytes: "bytes",
        characters: "characters",
        eitherSide: "days either side",
        capturedValue: "Captured value length",
        capturedPath: "Captured path length",
        distinctNames: "distinct event names",
    },
    fr: {
        bytes: "octets",
        characters: "caractères",
        eitherSide: "jours de part et d’autre",
        capturedValue: "Longueur d’une valeur capturée",
        capturedPath: "Longueur d’un chemin capturé",
        distinctNames: "noms d’événements distincts",
    },
    es: {
        bytes: "bytes",
        characters: "caracteres",
        eitherSide: "días en cualquier dirección",
        capturedValue: "Longitud de un valor capturado",
        capturedPath: "Longitud de una ruta capturada",
        distinctNames: "nombres de eventos distintos",
    },
    pt: {
        bytes: "bytes",
        characters: "caracteres",
        eitherSide: "dias para cada lado",
        capturedValue: "Tamanho de um valor capturado",
        capturedPath: "Tamanho de um caminho capturado",
        distinctNames: "nomes de eventos distintos",
    },
    de: {
        bytes: "Byte",
        characters: "Zeichen",
        eitherSide: "Tage in beide Richtungen",
        capturedValue: "Länge eines erfassten Werts",
        capturedPath: "Länge eines erfassten Pfads",
        distinctNames: "unterschiedliche Ereignisnamen",
    },
};

// The English page writes the property size as code does, 2048; the others
// as Intl writes the number.
const number = (locale: DocsLocale, value: number) =>
    locale === "en" ? `${value}` : plain(new Intl.NumberFormat(locale).format(value));

describe.each(LOCALES)("in %s", (locale) => {
    const words = WORDING[locale];

    describe("the limits page", () => {
        const limitsPage = readPage(locale, "reference/limits.md");

        it("documents the real event-name pattern", () => {
            expect(limitsPage).toContain(EVENT_NAME_PATTERN.source);
        });

        it("documents the real property size", () => {
            expect(limitsPage).toMatch(
                says(`${number(locale, LIMITS.MAX_PROPS_BYTES)} ${words.bytes}`),
            );
        });

        it("documents the real batch size", () => {
            expect(limitsPage).toContain(`| ${LIMITS.MAX_EVENTS_PER_BATCH} |`);
        });

        it("documents the real distinct-name cap", () => {
            expect(limitsPage).toContain(`| ${LIMITS.MAX_DISTINCT_EVENT_NAMES} |`);
        });

        it("documents the real identifier length", () => {
            expect(limitsPage).toContain(`| ${LIMITS.MAX_ID_LENGTH} ${words.characters} |`);
        });

        it("documents the real clock-skew window", () => {
            const days = LIMITS.MAX_CLOCK_SKEW_MS / 86_400_000;
            expect(limitsPage).toMatch(says(`${days} ${words.eitherSide}`));
        });

        it("documents the real captured-value and captured-path lengths", () => {
            // These two bound what the SDK adds to an event on the customer's behalf,
            // out of the customer's own property budget. A stale number here is a
            // promise about somebody else's data that we are not keeping.
            expect(limitsPage).toContain(
                `| ${words.capturedValue} | ${LIMITS.MAX_CAPTURED_VALUE_LENGTH} ${words.characters} |`,
            );
            expect(limitsPage).toContain(
                `| ${words.capturedPath} | ${LIMITS.MAX_CAPTURED_PATH_LENGTH} ${words.characters} |`,
            );
        });
    });

    describe("the naming guide", () => {
        const namingPage = readPage(locale, "guide/naming.md");

        it("quotes the pattern developers are actually validated against", () => {
            expect(namingPage).toContain(EVENT_NAME_PATTERN.source);
        });

        it("quotes the real distinct-name cap", () => {
            expect(namingPage).toMatch(
                says(`${LIMITS.MAX_DISTINCT_EVENT_NAMES} ${words.distinctNames}`),
            );
        });

        it("only shows example event names that would actually be accepted", () => {
            // A guide whose own examples fail validation is worse than no guide. The
            // negative examples are deliberately excluded: they are there to be wrong.
            const examples = [...namingPage.matchAll(/analytics\.track\("([a-z0-9_]+)"/g)];

            expect(examples.length).toBeGreaterThan(3);
            for (const [, name] of examples) {
                expect(EVENT_NAME_PATTERN.test(name!)).toBe(true);
            }
        });
    });
});
