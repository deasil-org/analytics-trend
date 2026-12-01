import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { SAME_AS_ENGLISH, type Message } from "./catalog.ts";
import { lockEntries } from "./lock.ts";
import { LOCALES, type Locale } from "./locale.ts";
import { MESSAGES } from "./messages.ts";

// The translations' own guards, as the web's
// app/i18n/catalogs.test.ts holds them for its catalogs. The type check
// already refuses a missing or misspelt key; these catch what a type cannot.

type Catalogs = Record<string, Record<string, Message>>;
const english = MESSAGES.en as unknown as Catalogs;
const others = LOCALES.filter((locale): locale is Exclude<Locale, "en"> => locale !== "en");

const forms = (message: Message): string[] =>
    typeof message === "string" ? [message] : Object.values(message);
const tokens = (text: string) =>
    [...text.matchAll(/\{(\w+)\}|<\/?(\w+)>/g)].map((match) => match[0]).sort();

describe.each(others)("the API's %s catalogs", (locale) => {
    const translated = MESSAGES[locale] as unknown as Catalogs;

    it("have every namespace and key the English has, and no other", () => {
        expect(Object.keys(translated).sort()).toEqual(Object.keys(english).sort());
        for (const [ns, messages] of Object.entries(english)) {
            expect(Object.keys(translated[ns] ?? {}).sort(), ns).toEqual(
                Object.keys(messages).sort(),
            );
        }
    });

    it("keep every placeholder and tag the English uses", () => {
        for (const [ns, messages] of Object.entries(english)) {
            for (const [key, message] of Object.entries(messages)) {
                const want = tokens(forms(message)[forms(message).length - 1]!);
                for (const form of forms(translated[ns]![key]!))
                    expect(tokens(form), `${ns}.${key}`).toEqual(want);
            }
        }
    });

    it("give every plural the forms the language needs", () => {
        const needed = new Intl.PluralRules(locale).resolvedOptions().pluralCategories;
        for (const [ns, messages] of Object.entries(translated)) {
            for (const [key, message] of Object.entries(messages)) {
                if (typeof message === "string") continue;
                for (const category of needed)
                    expect(message, `${ns}.${key} needs "${category}"`).toHaveProperty(category);
            }
        }
    });

    it("translate every string, unless it is the same in that language", () => {
        const untranslated: string[] = [];
        for (const [ns, messages] of Object.entries(english)) {
            for (const [key, message] of Object.entries(messages)) {
                const same = JSON.stringify(translated[ns]![key]) === JSON.stringify(message);
                if (same && !SAME_AS_ENGLISH[`${ns}.${key}`]?.includes(locale))
                    untranslated.push(`${ns}.${key}`);
            }
        }
        expect(untranslated).toEqual([]);
    });
});

describe("the API's translation lock", () => {
    it("matches the English as it is now", () => {
        const locked = JSON.parse(
            readFileSync(join(import.meta.dirname, "translated.lock.json"), "utf8"),
        ) as Record<string, string>;
        const current = lockEntries(english);
        const stale = Object.keys(current).filter((key) => locked[key] !== current[key]);
        const gone = Object.keys(locked).filter((key) => !(key in current));
        expect(
            [...stale, ...gone],
            "These English strings changed since they were translated. Update the fr, es, pt and de catalogs, then run `pnpm --filter api i18n:lock`.",
        ).toEqual([]);
    });
});
