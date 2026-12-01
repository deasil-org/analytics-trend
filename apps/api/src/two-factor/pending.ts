import type { FastifyRequest } from "fastify";

// A sign-in waiting for its code. A correct password
// starts one in the encrypted session cookie, without a userId, so
// requireSession still refuses every route; only a code, or setup, turns it
// into a session. It lasts 10 minutes.

export const PENDING_MS = 10 * 60_000;

export function startPending(request: FastifyRequest, userId: string, accountId?: string): void {
    const { session } = request;
    // Whoever was signed in here before is not any more.
    session.set("userId", undefined);
    session.set("authAt", undefined);
    session.set("pendingUserId", userId);
    session.set("pendingAt", Date.now());
    session.set("pendingMisses", 0);
    session.set("pendingAccountId", accountId);
    session.set("setupSecret", undefined);
}

export function readPending(
    request: FastifyRequest,
): { userId: string; accountId?: string } | null {
    const userId = request.session.get("pendingUserId");
    const at = request.session.get("pendingAt") ?? 0;
    if (!userId || Date.now() - at > PENDING_MS) return null;
    const accountId = request.session.get("pendingAccountId");
    return accountId ? { userId, accountId } : { userId };
}

export function clearPending(request: FastifyRequest): void {
    for (const key of [
        "pendingUserId",
        "pendingAt",
        "pendingMisses",
        "pendingAccountId",
        "setupSecret",
    ] as const) {
        request.session.set(key, undefined);
    }
}

/** The one way a sign-in finishes: the session the dashboard reads. */
export function finishSignIn(request: FastifyRequest, userId: string, accountId?: string): void {
    clearPending(request);
    request.session.set("userId", userId);
    request.session.set("authAt", Date.now());
    if (accountId) request.session.set("accountId", accountId);
}
