import { describe, expect, it } from "vitest";
import { hashRecoveryCode, newRecoveryCodes, normaliseRecoveryCode } from "./recovery.ts";

// Ten one-time codes: xxxx-xxxx of lowercase letters and
// digits, about 40 bits each, so a SHA-256 hash is enough to store them.

describe("recovery codes", () => {
    it("ten codes of the agreed shape", () => {
        const codes = newRecoveryCodes();
        expect(codes).toHaveLength(10);
        for (const code of codes) expect(code).toMatch(/^[a-z0-9]{4}-[a-z0-9]{4}$/);
        expect(new Set(codes).size).toBe(10);
    });

    it("normalises capitals and a missing dash", () => {
        expect(normaliseRecoveryCode("ABCD1234")).toBe("abcd-1234");
        expect(normaliseRecoveryCode(" abcd-1234 ")).toBe("abcd-1234");
        expect(normaliseRecoveryCode("abc-123")).toBeNull();
    });

    it("hashes are SHA-256 hex", () => {
        expect(hashRecoveryCode("abcd-1234")).toMatch(/^[0-9a-f]{64}$/);
        expect(hashRecoveryCode("abcd-1234")).toBe(hashRecoveryCode("abcd-1234"));
    });
});
