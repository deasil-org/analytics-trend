import { createHash } from "node:crypto";

// The docs' Content Security Policy. A static site cannot carry a
// per-request nonce, so it is enforced in two parts:
//
//   - Caddy sends DOCS_POLICY on every response (apps/docs/Caddyfile, which a
//     test holds to this string). It keeps everything to the site itself, and
//     allows inline scripts only because the second part narrows them;
//   - each page carries a <meta> policy, written at build time, whose
//     script-src names the SHA-256 hashes of that page's own inline scripts.
//
// A browser enforces both policies, so only the hashed scripts run, and
// nothing from another site loads.
export const DOCS_POLICY = [
    "default-src 'self'",
    "script-src 'self' 'unsafe-inline'",
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data:",
    "font-src 'self'",
    "media-src 'self'",
    "connect-src 'self'",
    "worker-src 'self'",
    "manifest-src 'self'",
    "object-src 'none'",
    "frame-src 'none'",
    "frame-ancestors 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "upgrade-insecure-requests",
].join("; ");

const INLINE_SCRIPT = /<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/g;

/** Adds the page's meta policy, naming its inline scripts by hash, before the first of them. */
export function withScriptHashes(html: string): string {
    const hashes = [...html.matchAll(INLINE_SCRIPT)].map(
        ([, body]) =>
            `'sha256-${createHash("sha256")
                .update(body ?? "")
                .digest("base64")}'`,
    );
    const meta = `<meta http-equiv="Content-Security-Policy" content="${["script-src 'self'", ...hashes].join(" ")}">`;

    const charset = /<meta charset="utf-8"\s*\/?>/i.exec(html);
    if (charset)
        return (
            html.slice(0, charset.index + charset[0].length) +
            meta +
            html.slice(charset.index + charset[0].length)
        );
    return html.replace(/<head>/i, `<head>${meta}`);
}
