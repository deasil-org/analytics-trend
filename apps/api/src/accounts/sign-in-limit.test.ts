import { describe, expect, it } from "vitest";
import { createSignInLimit } from "./sign-in-limit.ts";

// Failed sign-ins are limited per email and per address, in the API's memory
// only, and that memory holds neither: each is kept as a keyed hash under a key
// made at start and never written down, as the signup and demo limits do.
describe("the sign-in limit", () => {
    it("refuses an email after 10 failures and an address after 30", () => {
        const limit = createSignInLimit();
        const now = 1_000_000;
        for (let i = 0; i < 10; i += 1) limit.fail("ana@example.com", "203.0.113.4", now);
        expect(limit.blocked("ana@example.com", "198.51.100.1", now)).toBe(true);
        expect(limit.blocked("bo@example.com", "198.51.100.1", now)).toBe(false);
        for (let i = 0; i < 20; i += 1) limit.fail(`guess-${i}@example.com`, "203.0.113.4", now);
        expect(limit.blocked("bo@example.com", "203.0.113.4", now)).toBe(true);
        expect(limit.blocked("bo@example.com", "203.0.113.4", now + 15 * 60 * 1000 + 1)).toBe(
            false,
        );
    });

    it("holds no address and no email, only keyed hashes", () => {
        const limit = createSignInLimit();
        limit.fail("ana@example.com", "203.0.113.4", 1_000_000);
        const held = limit.keysHeld().join(" ");
        expect(held).not.toContain("ana@example.com");
        expect(held).not.toContain("203.0.113.4");
        expect(limit.keysHeld()).toHaveLength(2);
        expect(createSignInLimit().keyOf("203.0.113.4")).not.toBe(limit.keyOf("203.0.113.4"));
    });
});
