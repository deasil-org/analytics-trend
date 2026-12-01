import { createHmac, timingSafeEqual } from "node:crypto";
import { getSessionKey } from "../accounts/auth.ts";

// "Trust this browser for 30 days". The cookie holds the
// login's id and when it was issued, signed with the session key, and nothing
// about the browser; nothing is stored per browser either. Any password
// change, factor change or "Forget trusted browsers" after it was issued
// voids it, through the login's trustResetAt and passwordChangedAt.

export const TRUST_COOKIE = "analyticstrend_trusted";
export const TRUST_MS = 30 * 86_400_000;

type Login = { id: string; trustResetAt: Date | null; passwordChangedAt: Date | null };

const sign = (payload: string) =>
    createHmac("sha256", getSessionKey()).update(`trust:${payload}`).digest("base64url");

export function trustCookie(userId: string, now: Date): string {
    const payload = `${userId}.${now.getTime()}`;
    return `${payload}.${sign(payload)}`;
}

export function readTrust(value: string | undefined, user: Login, now: Date): boolean {
    const [userId, issued, mac] = value?.split(".") ?? [];
    if (!userId || !issued || !mac || userId !== user.id) return false;
    const expected = Buffer.from(sign(`${userId}.${issued}`));
    const given = Buffer.from(mac);
    if (given.length !== expected.length || !timingSafeEqual(given, expected)) return false;

    const issuedAt = Number(issued);
    if (
        !Number.isFinite(issuedAt) ||
        now.getTime() - issuedAt > TRUST_MS ||
        issuedAt > now.getTime()
    )
        return false;
    for (const reset of [user.trustResetAt, user.passwordChangedAt])
        if (reset && issuedAt < reset.getTime()) return false;
    return true;
}
