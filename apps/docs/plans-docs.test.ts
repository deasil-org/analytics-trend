import { describe, expect, it } from "vitest";
import { CURRENCIES, formatPrice, PAID_PLANS, pauseAt, priceOf } from "./hosted-plans.ts";
import type { DocsLocale } from "./.vitepress/i18n/index.ts";
import { hasHeading, LOCALES, plain, readPage, says, section } from "./docs-pages.ts";

// The docs state the same plans the code enforces,
// in every language, with numbers and prices as that language writes them.
const WORDING: Record<
    DocsLocale,
    {
        yearly: string;
        writeKeys: string;
        eventsAMonth: string;
        perSecond: string;
        perSender: string;
        daysAfter: string;
        freeBeforePlans: RegExp;
        notOpenYet: RegExp;
    }
> = {
    en: {
        yearly: "yearly",
        writeKeys: "write keys",
        eventsAMonth: "Events a month",
        perSecond: "50 a second",
        perSender: "10 a second",
        daysAfter: "60 days after",
        freeBeforePlans: /nothing during the beta|beta is free|trial clock/i,
        notOpenYet: /not open yet|until paid plans open|once paid plans open/i,
    },
    fr: {
        yearly: "annuel",
        writeKeys: "clés d’écriture",
        eventsAMonth: "Événements par mois",
        perSecond: "50 par seconde",
        perSender: "10 par seconde",
        daysAfter: "60 jours après",
        freeBeforePlans: /rien pendant la bêta|bêta est gratuite|compteur de l’essai/i,
        notOpenYet: /pas encore ouvertes|ouverture des offres payantes|offres payantes ouvertes/i,
    },
    es: {
        yearly: "anual",
        writeKeys: "claves de escritura",
        eventsAMonth: "Eventos al mes",
        perSecond: "50 por segundo",
        perSender: "10 por segundo",
        daysAfter: "60 días después",
        freeBeforePlans: /nada durante la beta|beta es gratuita|reloj de la prueba/i,
        notOpenYet: /aún no están abiertos|abran los planes de pago|abiertos los planes de pago/i,
    },
    pt: {
        yearly: "anual",
        writeKeys: "chaves de escrita",
        eventsAMonth: "Eventos por mês",
        perSecond: "50 por segundo",
        perSender: "10 por segundo",
        daysAfter: "60 dias depois",
        freeBeforePlans: /nada durante a beta|beta é gratuita|relógio do teste/i,
        notOpenYet: /ainda não estão abertos|planos pagos abrirem/i,
    },
    de: {
        yearly: "jährlich",
        writeKeys: "Schreibschlüssel",
        eventsAMonth: "Ereignisse pro Monat",
        perSecond: "50 pro Sekunde",
        perSender: "10 pro Sekunde",
        daysAfter: "60 Tage nach",
        freeBeforePlans: /nichts während der Beta|Beta ist kostenlos|Testuhr/i,
        notOpenYet: /noch nicht geöffnet|Tarife starten|Tarife geöffnet sind/i,
    },
};

describe.each(LOCALES)("in %s", (locale) => {
    const words = WORDING[locale];
    const guide = readPage(locale, "guide/plans-and-usage.md");
    const count = (value: number) =>
        plain(value.toLocaleString(locale === "en" ? "en-US" : locale));
    const price = (amount: number, currency: (typeof CURRENCIES)[number]) =>
        plain(formatPrice(amount, currency, locale));
    const row = (label: string) =>
        guide.split("\n").find((line) => line.startsWith(`| ${label} |`)) ?? "";

    describe("the Plans and usage guide", () => {
        it("lists every plan with its events, its pause point and its price in each currency", () => {
            for (const plan of PAID_PLANS) {
                expect(row(plan.name), plan.name).toContain(count(plan.events));
                expect(row(plan.name), plan.name).toContain(count(pauseAt(plan.id)));
                for (const currency of CURRENCIES)
                    expect(row(plan.name), `${plan.name} ${currency}`).toContain(
                        price(plan.prices[currency], currency),
                    );
            }
        });

        it("covers the trial, the warnings, the pause and the rate limit", () => {
            for (const id of [
                "the-free-trial",
                "what-counts",
                "warnings",
                "when-collection-pauses",
                "the-rate-limit",
            ]) {
                expect(hasHeading(guide, id), id).toBe(true);
            }
        });
    });

    describe("yearly prices in the guide", () => {
        it("list every plan yearly, at ten months, in each currency", () => {
            for (const plan of PAID_PLANS) {
                const yearly = row(`${plan.name} ${words.yearly}`);
                for (const currency of CURRENCIES)
                    expect(yearly, `${plan.name} ${currency}`).toContain(
                        price(priceOf(plan.id, "year", currency), currency),
                    );
            }
        });
    });

    describe("the reference", () => {
        it("documents the paused filter and the rate limit on the collector page", () => {
            const api = readPage(locale, "reference/collector-api.md");
            expect(api).toContain(`"filtered": "paused"`);
            expect(api).toContain("Retry-After");
        });

        it("puts the monthly events and the rate limit on the Limits page", () => {
            const limits = readPage(locale, "reference/limits.md");
            expect(limits).toMatch(says(words.eventsAMonth));
            expect(limits).toMatch(says(words.perSecond));
            expect(limits).toMatch(says(words.perSender));
        });
    });

    describe("the price words", () => {
        it("no longer say the product is free until paid plans open", () => {
            for (const page of ["guide/what-is-analyticstrend.md", "guide/members-and-roles.md"]) {
                expect(readPage(locale, page), page).not.toMatch(words.freeBeforePlans);
            }
        });
    });

    // Once billing opens: no page says paid plans are still to come, and the
    // guide says who sells the plans and where the refund policy is.
    describe("once paid plans are open", () => {
        it("no page says they are not open yet", () => {
            for (const page of ["guide/plans-and-usage.md", "guide/what-is-analyticstrend.md"]) {
                expect(readPage(locale, page), page).not.toMatch(words.notOpenYet);
            }
        });

        it("the guide names the statement line and links the refund policy in its language", () => {
            const paying = section(guide, "paying");
            expect(paying).toContain("LINK.COM*");
            expect(paying).toContain(
                `https://analyticstrend.com${locale === "en" ? "" : `/${locale}`}/refunds`,
            );
        });
    });

    // What happens when a trial ends without a plan.
    describe("the end of a trial", () => {
        it("is in the guide, day by day", () => {
            const ending = section(guide, "when-a-trial-ends");
            for (const day of ["14", "3", "30", "53", "60"])
                expect(ending).toMatch(new RegExp(`\\b${day}\\b`));
            expect(ending).toMatch(says(words.writeKeys));
        });

        it("is on the Limits page and the collector page", () => {
            expect(readPage(locale, "reference/limits.md")).toMatch(says(words.daysAfter));
            expect(readPage(locale, "reference/collector-api.md")).toMatch(/\| `402` \|/);
        });
    });
});

describe("where the plan and the usage are", () => {
    // The dashboard has a Usage page in every edition; on analyticstrend.com,
    // the plan, and the plan the usage fits, are on Billing. "Plan and usage"
    // is a page no copy has any more.
    const NAMES: Record<DocsLocale, { old: string; usage: string; billing: string }> = {
        en: { old: "Plan and usage", usage: "Usage", billing: "Billing" },
        fr: { old: "Offre et utilisation", usage: "Utilisation", billing: "Facturation" },
        es: { old: "Plan y uso", usage: "Uso", billing: "Facturación" },
        pt: { old: "Plano e uso", usage: "Uso", billing: "Cobrança" },
        de: { old: "Tarif und Nutzung", usage: "Nutzung", billing: "Abrechnung" },
    };
    it.each(LOCALES)("the %s guide names Usage and Billing, never Plan and usage", (locale) => {
        const page = plain(readPage(locale, "guide/plans-and-usage.md"));
        const names = NAMES[locale];
        expect(page).not.toContain(names.old);
        expect(page).toContain(`**${names.usage}**`);
        expect(page).toContain(`**${names.billing}**`);
    });
});
