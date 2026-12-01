import { afterEach, describe, expect, it } from "vitest";
import { getTwoFactorKey, openSecret, sealSecret } from "./crypto.ts";

// The second factor's secret is stored sealed with a key of its own, so a copy of the database alone cannot make codes.

const KEY = process.env.TWO_FACTOR_KEY;
afterEach(() => {
    process.env.TWO_FACTOR_KEY = KEY;
});

describe("sealing a secret", () => {
    it("a sealed secret opens with the same key and not with another", () => {
        const sealed = sealSecret("JBSWY3DPEHPK3PXP");
        expect(sealed).not.toContain("JBSWY3DPEHPK3PXP");
        expect(openSecret(sealed)).toBe("JBSWY3DPEHPK3PXP");

        process.env.TWO_FACTOR_KEY = "2".repeat(64);
        expect(() => openSecret(sealed)).toThrow();
    });

    it("the key must be 32 bytes", () => {
        process.env.TWO_FACTOR_KEY = "a".repeat(62);
        expect(() => getTwoFactorKey()).toThrow(/32 bytes/);
        delete process.env.TWO_FACTOR_KEY;
        expect(() => getTwoFactorKey()).toThrow(/TWO_FACTOR_KEY is not set/);
    });
});
