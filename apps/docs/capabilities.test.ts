import { describe, expect, it } from "vitest";
import { BETA_MEMBER_LIMIT } from "../api/src/accounts/invitations.ts";
import { RAW_WINDOW_DAYS } from "../api/src/analytics/scope.ts";
import { REMOVAL_DAY } from "../api/src/billing/lifecycle.ts";
import { WITHHELD_BELOW } from "../api/src/funnels/count.ts";
import { DEPTH_MAX, DEPTH_MIN, ROWS_MAX, ROWS_MIN } from "../api/src/journeys/build.ts";
import { PAID_PLANS, PAUSE_PERCENT, WARN_PERCENT } from "../api/src/plans/plans.ts";
import {
    MAX_FUNNEL_STEPS,
    MAX_FUNNELS,
    MAX_GOALS,
    MAX_TOKENS,
    MIN_FUNNEL_STEPS,
} from "../api/src/product-limits.ts";
import type { DocsLocale } from "./.vitepress/i18n/index.ts";
import { LOCALES, localePrefix, plain, readPage } from "./docs-pages.ts";

// The capabilities page is where search engines and AI assistants find the numbers,
// and they quote them. So each number is read from the code that enforces it,
// in every language.

type Phrases = {
    goals: (max: number) => string;
    funnels: (max: number, min: number, steps: number) => string;
    journeys: (depthMin: number, depthMax: number, rowsMin: number, rowsMax: number) => string;
    days: (days: number) => string;
    daysAfter: (days: number) => string;
    fewerThan: (count: number) => string;
    range: (smallest: string, largest: string) => string;
    warnings: (warn: string, full: string) => string;
    members: (count: number) => string;
    tokens: (count: number) => string;
};

const PHRASES: Record<DocsLocale, Phrases> = {
    en: {
        goals: (max) => `Up to ${max} a project`,
        funnels: (max, min, steps) => `Up to ${max} a project, each of ${min} to ${steps} steps`,
        journeys: (a, b, c, d) => `${a} to ${b} steps, ${c} to ${d} rows`,
        days: (days) => `${days} days`,
        daysAfter: (days) => `${days} days after`,
        fewerThan: (count) => `fewer than ${count} visitors`,
        range: (a, b) => `${a} to ${b}`,
        warnings: (warn, full) => `${warn} and ${full}`,
        members: (count) => `${count} an account on the free trial`,
        tokens: (count) => `Up to ${count} a person in each account`,
    },
    fr: {
        goals: (max) => `Jusqu’à ${max} par projet`,
        funnels: (max, min, steps) =>
            `Jusqu’à ${max} par projet, chacun de ${min} à ${steps} étapes`,
        journeys: (a, b, c, d) => `${a} à ${b} étapes, ${c} à ${d} lignes`,
        days: (days) => `${days} jours`,
        daysAfter: (days) => `${days} jours après`,
        fewerThan: (count) => `moins de ${count} visiteurs`,
        range: (a, b) => `De ${a} à ${b}`,
        warnings: (warn, full) => `${warn} et à ${full}`,
        members: (count) => `${count} par compte avec l’essai gratuit`,
        tokens: (count) => `Jusqu’à ${count} par personne dans chaque compte`,
    },
    es: {
        goals: (max) => `Hasta ${max} por proyecto`,
        funnels: (max, min, steps) =>
            `Hasta ${max} por proyecto, cada uno de ${min} a ${steps} pasos`,
        journeys: (a, b, c, d) => `De ${a} a ${b} pasos, de ${c} a ${d} filas`,
        days: (days) => `${days} días`,
        daysAfter: (days) => `${days} días después`,
        fewerThan: (count) => `menos de ${count} visitantes`,
        range: (a, b) => `De ${a} a ${b}`,
        warnings: (warn, full) => `${warn} y al ${full}`,
        members: (count) => `${count} por cuenta con la prueba gratuita`,
        tokens: (count) => `Hasta ${count} por persona en cada cuenta`,
    },
    pt: {
        goals: (max) => `Até ${max} por projeto`,
        funnels: (max, min, steps) => `Até ${max} por projeto, cada um de ${min} a ${steps} etapas`,
        journeys: (a, b, c, d) => `De ${a} a ${b} etapas, de ${c} a ${d} linhas`,
        days: (days) => `${days} dias`,
        daysAfter: (days) => `${days} dias depois`,
        fewerThan: (count) => `menos de ${count} visitantes`,
        range: (a, b) => `De ${a} a ${b}`,
        warnings: (warn, full) => `${warn} e em ${full}`,
        members: (count) => `${count} por conta no teste grátis`,
        tokens: (count) => `Até ${count} por pessoa em cada conta`,
    },
    de: {
        goals: (max) => `Bis zu ${max} pro Projekt`,
        funnels: (max, min, steps) =>
            `Bis zu ${max} pro Projekt, jeder mit ${min} bis ${steps} Schritten`,
        journeys: (a, b, c, d) => `${a} bis ${b} Schritte, ${c} bis ${d} Zeilen`,
        days: (days) => `${days} Tage`,
        daysAfter: (days) => `${days} Tage nach`,
        fewerThan: (count) => `weniger als ${count} Besucher`,
        range: (a, b) => `${a} bis ${b}`,
        warnings: (warn, full) => `${warn} und ${full}`,
        members: (count) => `${count} pro Konto in der kostenlosen Testphase`,
        tokens: (count) => `Bis zu ${count} pro Person in jedem Konto`,
    },
};

// A row is found where the English page has it: the tables are the same in
// every language, row for row.
const tableRows = (text: string) => text.split("\n").filter((line) => line.startsWith("| "));
const english = tableRows(readPage("en", "reference/capabilities.md"));
const at = (label: string) =>
    english.findIndex((line) => line.startsWith(`| ${label} |`) || line.startsWith(`| [${label}]`));

describe.each(LOCALES)("the capabilities and limits, in %s", (locale) => {
    const page = readPage(locale, "reference/capabilities.md");
    const rows = tableRows(page);
    const row = (label: string) => plain(rows[at(label)] ?? "");
    const say = PHRASES[locale];
    const count = (value: number) =>
        plain(value.toLocaleString(locale === "en" ? "en-US" : locale));
    const percent = (value: number) =>
        plain(
            new Intl.NumberFormat(locale === "en" ? "en-US" : locale, { style: "percent" }).format(
                value / 100,
            ),
        );

    it("has the English page's rows", () => {
        expect(rows.length).toBe(english.length);
    });

    it("state the goal, funnel and journey bounds the code enforces", () => {
        expect(row("Goals")).toContain(say.goals(MAX_GOALS));
        expect(row("Funnels")).toContain(
            say.funnels(MAX_FUNNELS, MIN_FUNNEL_STEPS, MAX_FUNNEL_STEPS),
        );
        expect(row("Journeys")).toContain(say.journeys(DEPTH_MIN, DEPTH_MAX, ROWS_MIN, ROWS_MAX));
    });

    it("state how long individual events are kept, and when an account's data goes", () => {
        expect(row("Individual events")).toContain(say.days(RAW_WINDOW_DAYS));
        expect(row("An account with no plan")).toContain(say.daysAfter(REMOVAL_DAY));
    });

    it("state the privacy floor", () => {
        expect(row("Funnels and journeys")).toContain(say.fewerThan(WITHHELD_BELOW));
    });

    it("state the plans' range, warnings and pause", () => {
        const [smallest, largest] = [PAID_PLANS[0]!, PAID_PLANS.at(-1)!];
        expect(row("Events a month")).toContain(
            say.range(count(smallest.events), count(largest.events)),
        );
        expect(row("Warnings")).toContain(say.warnings(percent(WARN_PERCENT), percent(100)));
        expect(row("Over the plan")).toContain(percent(PAUSE_PERCENT));
    });

    it("state the members and tokens an account can have", () => {
        expect(row("Members")).toContain(say.members(BETA_MEMBER_LIMIT));
        expect(row("Access tokens")).toContain(say.tokens(MAX_TOKENS));
    });

    // By the limits page's own title, in the same language.
    it("link the collector's own limits, and are linked from them", () => {
        const title = /^# (.+)$/m.exec(readPage(locale, "reference/limits.md"))![1]!;
        expect(page).toContain(`[${title}](${localePrefix(locale)}/reference/limits)`);
    });
});
