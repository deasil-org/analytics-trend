import { describe, expect, it } from "vitest";
import { createSignupLimit } from "./signup-limit.server.ts";

describe("the signup limit", () => {
    it("gives one address two places in 24 hours, then none until the day has passed", () => {
        let now = 0;
        const limit = createSignupLimit({ now: () => now });

        expect(limit.take("203.0.113.9")).toBeTypeOf("function");
        expect(limit.take("203.0.113.9")).toBeTypeOf("function");
        expect(limit.take("203.0.113.9")).toBeNull();
        expect(limit.take("198.51.100.1")).toBeTypeOf("function");
        now = 86_400_001;
        expect(limit.take("203.0.113.9")).toBeTypeOf("function");
    });

    // A place is taken before the API is asked, so requests sent at once cannot
    // all pass before any is counted (review I2). A signup that fails gives its
    // place back, so only successes count.
    it("gives a place back when the signup it was taken for fails", () => {
        const limit = createSignupLimit();
        const first = limit.take("203.0.113.9");
        limit.take("203.0.113.9");
        expect(limit.take("203.0.113.9")).toBeNull();

        first!();

        expect(limit.take("203.0.113.9")).toBeTypeOf("function");
    });

    it("holds keyed hashes, never the address", () => {
        const limit = createSignupLimit();
        limit.take("203.0.113.9");

        expect(limit.heldKeys().join()).not.toContain("203.0.113.9");
        expect(limit.heldKeys()[0]).toMatch(/^[0-9a-f]{64}$/);
    });

    it("forgets an address once its day has passed, rather than keeping it", () => {
        let now = 0;
        const limit = createSignupLimit({ now: () => now });
        limit.take("203.0.113.9");
        now = 86_400_001;
        limit.take("198.51.100.1");

        expect(limit.heldKeys()).toHaveLength(1);
    });
});
