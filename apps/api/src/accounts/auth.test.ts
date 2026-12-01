import { afterEach, describe, expect, it } from "vitest";
import { getSessionKey, hashPassword, verifyPassword } from "./auth.ts";

const ORIGINAL_SECRET = process.env.SESSION_SECRET;

afterEach(() => {
    if (ORIGINAL_SECRET === undefined) delete process.env.SESSION_SECRET;
    else process.env.SESSION_SECRET = ORIGINAL_SECRET;
});

describe("hashPassword", () => {
    it("does not store the password and verifies it back", async () => {
        const hash = await hashPassword("correct horse battery staple");

        expect(hash).not.toContain("correct horse battery staple");
        expect(await verifyPassword("correct horse battery staple", hash)).toBe(true);
    });

    it("rejects the wrong password", async () => {
        const hash = await hashPassword("correct horse battery staple");

        expect(await verifyPassword("Correct Horse Battery Staple", hash)).toBe(false);
    });

    it("produces a different hash each time for the same password", async () => {
        // A per-hash salt is what stops two users who picked the same password
        // being identifiable as such from the database alone.
        expect(await hashPassword("same")).not.toBe(await hashPassword("same"));
    });
});

describe("getSessionKey", () => {
    it("decodes a 64-character hex secret to 32 bytes", () => {
        process.env.SESSION_SECRET = "a".repeat(64);

        expect(getSessionKey()).toHaveLength(32);
    });

    it("refuses to start without a secret", () => {
        delete process.env.SESSION_SECRET;

        expect(() => getSessionKey()).toThrow(/SESSION_SECRET is not set/);
    });

    it("refuses a secret of the wrong length", () => {
        // Silently accepting a short key would produce a weaker cookie than the
        // deployment believes it has, and nothing downstream would ever say so.
        process.env.SESSION_SECRET = "abcd";

        expect(() => getSessionKey()).toThrow(/32 bytes/);
    });
});
