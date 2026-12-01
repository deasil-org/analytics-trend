import { createHmac, timingSafeEqual } from "node:crypto";
import { getSessionKey } from "../accounts/auth.ts";

// The link in a report or an alert that turns that one email off, for that one
// account. Signed rather than stored: nothing to look
// up, nothing to leak, and it cannot be changed to unsubscribe someone else.

export type NoticeKind = "weekly-report" | "no-events" | "spike";
const KINDS: readonly NoticeKind[] = ["weekly-report", "no-events", "spike"];

function sign(payload: string): string {
    return createHmac("sha256", getSessionKey())
        .update(`unsubscribe:${payload}`)
        .digest("base64url");
}

// A SHA-256 HMAC in base64url is always this long, so the signature needs no
// separator: the token is one run of URL-safe characters, which the web
// server's request log masks whole (apps/web/app/lib/url.ts). A "." would end
// the masked part early and log the rest.
const SIGNATURE_LENGTH = 43;

export function unsubscribeToken(userId: string, accountId: string, kind: NoticeKind): string {
    const payload = Buffer.from(JSON.stringify([userId, accountId, kind])).toString("base64url");
    return `${payload}${sign(payload)}`;
}

export function readUnsubscribeToken(
    token: string,
): { userId: string; accountId: string; kind: NoticeKind } | null {
    if (!/^[A-Za-z0-9_-]+$/.test(token) || token.length <= SIGNATURE_LENGTH) return null;
    const payload = token.slice(0, -SIGNATURE_LENGTH);
    const signature = token.slice(-SIGNATURE_LENGTH);
    const expected = Buffer.from(sign(payload));
    const given = Buffer.from(signature);
    if (expected.length !== given.length || !timingSafeEqual(expected, given)) return null;
    try {
        const [userId, accountId, kind] = JSON.parse(
            Buffer.from(payload, "base64url").toString("utf8"),
        ) as unknown[];
        if (
            typeof userId !== "string" ||
            typeof accountId !== "string" ||
            !KINDS.includes(kind as NoticeKind)
        )
            return null;
        return { userId, accountId, kind: kind as NoticeKind };
    } catch {
        return null;
    }
}

// What mail apps read for their own Unsubscribe button, and a POST to the same
// address unsubscribes at once (RFC 8058).
export function unsubscribeHeaders(url: string): Record<string, string> {
    return {
        "List-Unsubscribe": `<${url}>`,
        "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
    };
}

export function unsubscribeUrl(
    appUrl: string,
    userId: string,
    accountId: string,
    kind: NoticeKind,
): string {
    return `${appUrl.replace(/\/+$/, "")}/unsubscribe/${unsubscribeToken(userId, accountId, kind)}`;
}
