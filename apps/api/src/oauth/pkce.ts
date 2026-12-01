import { createHash, timingSafeEqual } from "node:crypto";

// PKCE (RFC 7636), S256 only: the client proves at the token endpoint that it
// is the one that started the sign-in, by the verifier whose hash it sent.

// RFC 7636 §4.1: 43 to 128 unreserved characters.
const VERIFIER = /^[A-Za-z0-9\-._~]{43,128}$/;
// The base64url of a SHA-256: 43 characters, no padding.
export const CHALLENGE = /^[A-Za-z0-9_-]{43}$/;

/** Whether this verifier's S256 hash is the challenge the sign-in began with. */
export function verifyPkce(verifier: string, challenge: string): boolean {
    if (!VERIFIER.test(verifier) || !CHALLENGE.test(challenge)) return false;
    const hashed = Buffer.from(createHash("sha256").update(verifier).digest("base64url"));
    return timingSafeEqual(hashed, Buffer.from(challenge));
}
