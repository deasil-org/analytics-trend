import { describe, expect, it } from "vitest";
import { COLLECT_RATE, createRateLimiter } from "./rate-limit.ts";

describe("createRateLimiter", () => {
    it("allows a burst, then says how long to wait", () => {
        let now = 0;
        const limiter = createRateLimiter({ perSecond: 50, burst: 500, now: () => now });
        for (let batch = 0; batch < 5; batch += 1) expect(limiter.take("p1", 100)).toBe(0);
        expect(limiter.take("p1", 100)).toBe(2);
        now += 2_000;
        expect(limiter.take("p1", 100)).toBe(0);
    });

    it("keeps each project's bucket apart", () => {
        const limiter = createRateLimiter({ perSecond: 1, burst: 3, now: () => 0 });
        expect(limiter.take("p1", 3)).toBe(0);
        expect(limiter.take("p1", 1)).toBe(1);
        expect(limiter.take("p2", 3)).toBe(0);
    });

    it("refills no higher than the burst", () => {
        let now = 0;
        const limiter = createRateLimiter({ perSecond: 50, burst: 500, now: () => now });
        now += 3_600_000;
        expect(limiter.take("p1", 500)).toBe(0);
        expect(limiter.take("p1", 1)).toBe(1);
    });

    it("is 50 a second with bursts of 500 for the collector", () => {
        expect(COLLECT_RATE).toEqual({ perSecond: 50, burst: 500 });
    });
});
