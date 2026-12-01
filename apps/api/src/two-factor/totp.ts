import { Secret, TOTP } from "otpauth";
import QRCode from "qrcode";

// Authenticator codes: RFC 6238 with every app's
// defaults, so any authenticator or password manager reads the same QR code.

const ISSUER = "AnalyticsTrend";
const PERIOD_MS = 30_000;

const totp = (secret: string, label = "") =>
    new TOTP({
        issuer: ISSUER,
        label,
        secret,
        algorithm: "SHA1",
        digits: 6,
        period: PERIOD_MS / 1000,
    });

/** 20 random bytes, as base32. */
export function newSecret(): string {
    return new Secret({ size: 20 }).base32;
}

/** The key as it is shown beside the QR code: groups of four. */
export function formatKey(secret: string): string {
    return secret.match(/.{1,4}/g)?.join(" ") ?? secret;
}

export function otpauthUri(secret: string, email: string): string {
    return totp(secret, email).toString();
}

/** Drawn here, never by a third-party service. */
export function qrSvg(uri: string): Promise<string> {
    return QRCode.toString(uri, { type: "svg", margin: 1 });
}

/** Six digits, with any spaces or dashes a paste brings; null otherwise. */
export function normaliseCode(input: string): string | null {
    const digits = input.replace(/[\s-]/g, "");
    return /^\d{6}$/.test(digits) ? digits : null;
}

/**
 * A code from this step or one either side, for clock drift, and only from a
 * step later than the last one used, so a code seen once cannot be used again.
 */
export function checkCode(
    secret: string,
    code: string,
    lastStep: number | null,
    now: Date,
): { ok: true; step: number } | { ok: false } {
    const token = normaliseCode(code);
    if (!token) return { ok: false };
    const delta = totp(secret).validate({ token, timestamp: now.getTime(), window: 1 });
    if (delta === null) return { ok: false };
    const step = Math.floor(now.getTime() / PERIOD_MS) + delta;
    if (lastStep !== null && step <= lastStep) return { ok: false };
    return { ok: true, step };
}
