import { describe, expect, it } from "vitest";
import { languageOf } from "./language.ts";

describe("languageOf", () => {
    it("keeps the first preference's primary language only", () => {
        expect(languageOf("pt-BR,pt;q=0.9,en;q=0.8")).toBe("pt");
        expect(languageOf("zh-Hant-TW")).toBe("zh");
        expect(languageOf("en")).toBe("en");
    });

    it("folds case and tolerates spaces and underscores", () => {
        expect(languageOf("  FR-ca , en;q=0.5")).toBe("fr");
        expect(languageOf("de_AT")).toBe("de");
    });

    it("accepts the few three-letter codes browsers offer without a two-letter one", () => {
        expect(languageOf("fil-PH")).toBe("fil");
    });

    it("gives nothing for what is not a listed language", () => {
        for (const header of [
            "*",
            "xx",
            "eng",
            "",
            "en'; DROP TABLE x;--",
            "\u0000en",
            undefined,
        ]) {
            expect(languageOf(header)).toBeNull();
        }
    });

    it("does not parse a header longer than 256 characters", () => {
        expect(languageOf(`en,${"x".repeat(300)}`)).toBeNull();
    });
});
