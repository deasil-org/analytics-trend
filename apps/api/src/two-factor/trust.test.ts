import { describe, expect, it } from "vitest";
import { readTrust, trustCookie } from "./trust.ts";

// A trusted browser: a cookie holding only the login and
// when it was issued, signed, good for 30 days unless something since voids it.

const NOW = new Date("2026-11-01T12:00:00Z");
const DAY = 86_400_000;
const user = { id: "cluser1", trustResetAt: null, passwordChangedAt: null };

describe("a trusted-browser cookie", () => {
    it("is good for its own login for 30 days", () => {
        const value = trustCookie(user.id, NOW);
        expect(readTrust(value, user, new Date(NOW.getTime() + 29 * DAY))).toBe(true);
        expect(readTrust(value, user, new Date(NOW.getTime() + 31 * DAY))).toBe(false);
        expect(readTrust(value, { ...user, id: "cluser2" }, NOW)).toBe(false);
    });

    it("is void once trust or the password was reset after it was issued", () => {
        const value = trustCookie(user.id, NOW);
        const later = new Date(NOW.getTime() + 1000);
        expect(readTrust(value, { ...user, trustResetAt: later }, NOW)).toBe(false);
        expect(readTrust(value, { ...user, passwordChangedAt: later }, NOW)).toBe(false);
        expect(
            readTrust(value, { ...user, trustResetAt: new Date(NOW.getTime() - 1000) }, NOW),
        ).toBe(true);
    });

    it("cannot be altered or forged", () => {
        const value = trustCookie(user.id, NOW);
        const [id, , mac] = value.split(".");
        expect(readTrust(`${id}.${NOW.getTime() + DAY}.${mac}`, user, NOW)).toBe(false);
        expect(readTrust(`${user.id}.${NOW.getTime()}.forged`, user, NOW)).toBe(false);
        expect(readTrust(undefined, user, NOW)).toBe(false);
    });
});
