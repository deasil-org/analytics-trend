import { TOTP } from "otpauth";
import { describe, expect, it } from "vitest";
import { checkCode, formatKey, newSecret, normaliseCode, otpauthUri, qrSvg } from "./totp.ts";

// Codes as every authenticator makes them: SHA-1, six
// digits, 30-second steps, a step either side for drift, each step once.

const NOW = new Date("2026-11-01T12:00:00Z");
const codeAt = (secret: string, at: Date) =>
    new TOTP({ secret, algorithm: "SHA1", digits: 6, period: 30 }).generate({
        timestamp: at.getTime(),
    });
const step = (at: Date) => Math.floor(at.getTime() / 30_000);

describe("checking a code", () => {
    it("accepts the current step and one either side", () => {
        const secret = newSecret();
        for (const offset of [0, -30_000, 30_000]) {
            const at = new Date(NOW.getTime() + offset);
            expect(checkCode(secret, codeAt(secret, at), null, NOW)).toEqual({
                ok: true,
                step: step(at),
            });
        }
        expect(
            checkCode(secret, codeAt(secret, new Date(NOW.getTime() - 60_000)), null, NOW),
        ).toEqual({ ok: false });
    });

    it("refuses a step already used", () => {
        const secret = newSecret();
        expect(checkCode(secret, codeAt(secret, NOW), step(NOW), NOW)).toEqual({ ok: false });
    });

    it("refuses a wrong code", () => {
        const secret = newSecret();
        const wrong = codeAt(secret, NOW) === "000000" ? "111111" : "000000";
        expect(checkCode(secret, wrong, null, NOW)).toEqual({ ok: false });
    });

    it("reads codes as people paste them", () => {
        expect(normaliseCode(" 123 456 ")).toBe("123456");
        expect(normaliseCode("123-456")).toBe("123456");
        expect(normaliseCode("12345")).toBeNull();
        expect(normaliseCode("abcdef")).toBeNull();
    });
});

describe("the key and its QR code", () => {
    it("a new secret is 20 bytes of base32", () => {
        expect(newSecret()).toMatch(/^[A-Z2-7]{32}$/);
    });

    it("shows the key in groups of four", () => {
        expect(formatKey("JBSWY3DPEHPK3PXP")).toBe("JBSW Y3DP EHPK 3PXP");
    });

    it("names AnalyticsTrend and the email", () => {
        const uri = otpauthUri("JBSWY3DPEHPK3PXP", "pat@example.com");
        expect(uri.startsWith("otpauth://totp/AnalyticsTrend:")).toBe(true);
        for (const part of ["issuer=AnalyticsTrend", "digits=6", "period=30", "algorithm=SHA1"])
            expect(uri).toContain(part);
    });

    it("draws the QR code as SVG", async () => {
        expect(await qrSvg(otpauthUri("JBSWY3DPEHPK3PXP", "pat@example.com"))).toMatch(/^<svg/);
    });
});
