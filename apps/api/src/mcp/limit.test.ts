import { describe, expect, it } from "vitest";
import { createLimiter } from "./limit.ts";

describe("createLimiter", () => {
    it("allows the limit within a window, then says how long to wait", () => {
        const limiter = createLimiter({ limit: 3, windowMs: 60_000 });
        expect(limiter.take("a", 0)).toEqual({ ok: true });
        expect(limiter.take("a", 10_000)).toEqual({ ok: true });
        expect(limiter.take("a", 20_000)).toEqual({ ok: true });
        expect(limiter.take("a", 30_000)).toEqual({ ok: false, retryAfterSeconds: 30 });
    });

    it("slides: a call leaves the window a minute after it was made", () => {
        const limiter = createLimiter({ limit: 2, windowMs: 60_000 });
        limiter.take("a", 0);
        limiter.take("a", 30_000);
        expect(limiter.take("a", 59_999).ok).toBe(false);
        expect(limiter.take("a", 60_000).ok).toBe(true);
    });

    it("counts each key apart, and forgets a key whose window is empty", () => {
        const limiter = createLimiter({ limit: 1, windowMs: 1_000 });
        expect(limiter.take("a", 0).ok).toBe(true);
        expect(limiter.take("b", 0).ok).toBe(true);
        expect(limiter.size()).toBe(2);
        limiter.take("c", 5_000);
        expect(limiter.size()).toBe(1);
    });

    // Keys can be anyone's choosing (a made-up code at the token endpoint), so
    // a take must not walk every key held: that would make each call cost as
    // much as all the calls before it in the window.
    it("looks at the keys it holds at most once a window, however many there are", () => {
        const limiter = createLimiter({ limit: 60, windowMs: 60_000 });
        for (let i = 0; i < 10_000; i++) expect(limiter.take(`key-${i}`, i).ok).toBe(true);
        const looked = limiter.keysLooked();
        for (let i = 0; i < 10_000; i++) limiter.take(`more-${i}`, 10_000 + i);
        expect(limiter.keysLooked()).toBe(looked);
        // A window on, one sweep forgets every key whose window is empty, once.
        limiter.take("later", 200_000);
        expect(limiter.size()).toBe(1);
        const swept = limiter.keysLooked();
        expect(swept - looked).toBeLessThanOrEqual(20_001);
        limiter.take("later-still", 200_001);
        expect(limiter.keysLooked()).toBe(swept);
    });

    it("holds at most so many keys, letting go of the oldest", () => {
        const limiter = createLimiter({ limit: 1, windowMs: 60_000, maxKeys: 100 });
        for (let i = 0; i < 150; i++) limiter.take(`key-${i}`, i);
        expect(limiter.size()).toBe(100);
        // The newest are still counted; the oldest were let go, so start again.
        expect(limiter.take("key-149", 200).ok).toBe(false);
        expect(limiter.take("key-0", 200).ok).toBe(true);
    });

    it("still counts a key apart from the sweep", () => {
        const limiter = createLimiter({ limit: 2, windowMs: 1_000 });
        limiter.take("a", 0);
        limiter.take("a", 500);
        expect(limiter.blocked("a", 900)).toBe(true);
        expect(limiter.blocked("a", 1_000)).toBe(false);
        expect(limiter.take("a", 1_000).ok).toBe(true);
    });
});
