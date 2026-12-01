import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { SAME_AS_ENGLISH, type Message } from "./catalog.ts";
import { lockEntries } from "./lock.ts";
import { LOCALES, type Locale } from "./locales.ts";
import { allMessages } from "./messages.server.ts";

// The translations' own guards. The type check already
// refuses a missing or misspelt key; these catch what a type cannot see.

const english = allMessages("en");
const others = LOCALES.filter((locale): locale is Exclude<Locale, "en"> => locale !== "en");

const forms = (message: Message): string[] =>
    typeof message === "string" ? [message] : Object.values(message);
const tokens = (text: string) =>
    [...text.matchAll(/\{(\w+)\}|<\/?(\w+)>/g)].map((match) => match[0]).sort();

describe.each(others)("the %s catalogs", (locale) => {
    const translated = allMessages(locale);

    it("have every namespace and key the English has, and no other", () => {
        expect(Object.keys(translated).sort()).toEqual(Object.keys(english).sort());
        for (const [ns, messages] of Object.entries(english)) {
            expect(Object.keys(translated[ns as keyof typeof translated] ?? {}).sort(), ns).toEqual(
                Object.keys(messages).sort(),
            );
        }
    });

    // A dropped {count} or <link> is a sentence that silently loses a number or
    // a link in one language only.
    it("keep every placeholder and tag the English uses", () => {
        for (const [ns, messages] of Object.entries(english)) {
            for (const [key, message] of Object.entries(messages as Record<string, Message>)) {
                const want = tokens(forms(message)[forms(message).length - 1]!);
                for (const form of forms(
                    (translated as Record<string, Record<string, Message>>)[ns]![key]!,
                )) {
                    expect(tokens(form), `${ns}.${key}`).toEqual(want);
                }
            }
        }
    });

    it("give every plural the forms the language needs", () => {
        const needed = new Intl.PluralRules(locale).resolvedOptions().pluralCategories;
        for (const [ns, messages] of Object.entries(translated)) {
            for (const [key, message] of Object.entries(messages as Record<string, Message>)) {
                if (typeof message === "string") continue;
                for (const category of needed)
                    expect(message, `${ns}.${key} needs "${category}"`).toHaveProperty(category);
            }
        }
    });

    // English pasted in to satisfy the type check is the cheapest way to make
    // these pass, and the one this exists to catch.
    it("translate every string, unless it is the same in that language", () => {
        const untranslated: string[] = [];
        for (const [ns, messages] of Object.entries(english)) {
            for (const [key, message] of Object.entries(messages as Record<string, Message>)) {
                const same =
                    JSON.stringify(
                        (translated as Record<string, Record<string, Message>>)[ns]![key],
                    ) === JSON.stringify(message);
                if (same && !SAME_AS_ENGLISH[`${ns}.${key}`]?.includes(locale))
                    untranslated.push(`${ns}.${key}`);
            }
        }
        expect(untranslated).toEqual([]);
    });
});

describe("the translation lock", () => {
    // A changed English string is a stale translation in four languages. The
    // lock is what remembers the English the translations were last made from.
    it("matches the English as it is now", () => {
        const locked = JSON.parse(
            readFileSync(join(import.meta.dirname, "translated.lock.json"), "utf8"),
        ) as Record<string, string>;
        const current = lockEntries(english);
        const stale = Object.keys(current).filter((key) => locked[key] !== current[key]);
        const gone = Object.keys(locked).filter(
            (key) => !key.startsWith("prose:") && !(key in current),
        );
        expect(
            [...stale, ...gone],
            "These English strings changed since they were translated. Update the fr, es, pt and de catalogs, then run `pnpm --filter web i18n:lock`.",
        ).toEqual([]);
    });
});
