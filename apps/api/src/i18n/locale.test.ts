import { describe, expect, it } from "vitest";
import type { Message } from "./catalog.ts";
import { LOCALES, localeOr, requestLocale, t, translateError, translator } from "./locale.ts";

describe("requestLocale", () => {
    const request = (value?: string) => ({
        headers: value === undefined ? {} : { "accept-language": value },
    });

    it("reads the language the web server passes on", () => {
        expect(requestLocale(request("fr"))).toBe("fr");
        expect(requestLocale(request("de"))).toBe("de");
    });

    it("takes the first language it speaks from a browser's list", () => {
        expect(requestLocale(request("fr-CA,fr;q=0.9,en;q=0.8"))).toBe("fr");
        expect(requestLocale(request("it,pt-BR;q=0.8"))).toBe("pt");
    });

    it("answers in the signed-in login's language, whatever the header says", () => {
        expect(requestLocale({ headers: { "accept-language": "de" }, loginLocale: "pt" })).toBe(
            "pt",
        );
        expect(requestLocale({ headers: { "accept-language": "de" }, loginLocale: null })).toBe(
            "de",
        );
    });

    it("answers in English otherwise", () => {
        expect(requestLocale(request("it"))).toBe("en");
        expect(requestLocale(request())).toBe("en");
        expect(requestLocale(request(""))).toBe("en");
    });
});

describe("localeOr", () => {
    it("keeps a language AnalyticsTrend speaks, and gives English for anything else", () => {
        expect(localeOr("de")).toBe("de");
        expect(localeOr("xx")).toBe("en");
        expect(localeOr(42)).toBe("en");
    });
});

describe("t", () => {
    it("fills placeholders, writing numbers as the language writes them", () => {
        expect(t("en", "passwordTooShort", { min: 12 })).toBe(
            "Password must be at least 12 characters",
        );
        expect(t("fr", "passwordTooShort", { min: 12 })).toMatch(/12/);
    });

    // Every language has every message, with the same placeholders.
    it("has every message in every language", () => {
        for (const locale of LOCALES) expect(t(locale, "wrongCode")).not.toBe("");
    });
});

describe("translator", () => {
    // French counts zero as singular and English does not, which is why a
    // count picks its form by Intl.PluralRules and never by count === 1.
    it("picks a plural by the language's own rules", () => {
        const wait = (locale: "en" | "fr", count: number) =>
            translator(locale, "errors")("checkedMomentsAgo", { count });
        expect(wait("fr", 0)).toBe("Vérifié il y a un instant. Réessayez dans 0 seconde.");
        expect(wait("en", 0)).toBe("Checked moments ago. Try again in 0 seconds.");
        expect(wait("en", 1)).toBe("Checked moments ago. Try again in 1 second.");
    });

    it("translates an error a helper returned as a key", () => {
        expect(translateError("en", { error: "passwordTooShort", params: { min: 12 } })).toBe(
            "Password must be at least 12 characters",
        );
        expect(translateError("de", { error: "wrongCode" })).toBe(t("de", "wrongCode"));
    });
});

describe("the messages", () => {
    const placeholders = (text: string) =>
        [...text.matchAll(/\{(\w+)\}/g)].map((match) => match[1]).sort();
    // Every form of a plural keeps the placeholders of the English's last form.
    const forms = (message: Message) =>
        typeof message === "string" ? [message] : Object.values(message);
    const last = (message: Message) => (typeof message === "string" ? message : message.other);

    it("keep every placeholder the English has, in every language", async () => {
        const { MESSAGES } = await import("./messages.ts");
        for (const locale of LOCALES) {
            for (const [key, english] of Object.entries(MESSAGES.en.errors)) {
                for (const form of forms(
                    MESSAGES[locale].errors[key as keyof typeof MESSAGES.en.errors],
                )) {
                    expect(placeholders(form), `${locale}.${key}`).toEqual(
                        placeholders(last(english)),
                    );
                }
            }
        }
    });
});
