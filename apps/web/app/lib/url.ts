export type UrlSource = {
    headers: Record<string, string | string[] | undefined>;
    protocol: string;
    rawUrl: string;
};

// Reconstructs the URL the browser actually asked for.
//
// `protocol` is whatever this server's own socket used, which behind a
// TLS-terminating proxy is always "http". React Router's CSRF check compares
// the reconstructed origin against the browser's real Origin header, so
// trusting the socket makes every non-GET request fail with a 400 in
// production while passing every local test, where there is no proxy and both
// sides happen to agree. That precise bug has shipped before and broke
// every admin save until it was found. Caddy sets X-Forwarded-Proto by
// default, so prefer it whenever it is present as a single value.
export function requestUrl({ headers, protocol, rawUrl }: UrlSource): string {
    const forwarded = headers["x-forwarded-proto"];
    const resolved =
        typeof forwarded === "string" ? (forwarded.split(",")[0]?.trim() ?? protocol) : protocol;

    return `${resolved}://${String(headers.host)}${rawUrl}`;
}

// A `next` parameter is only ever a path on this site. Anything else, such as
// "//evil.example" (a protocol-relative URL), a full URL, or a backslash that
// some browsers read as a slash, is dropped, so a sign-in link can never
// bounce someone to another site afterwards. So is any control character or
// space: a browser drops a tab or a newline from an address before reading
// it, so "/\t/evil.example" would be "//evil.example".
// Checked by code rather than by a pattern, which would have to hold the
// control characters it refuses.
const unsafeInNext = (value: string) =>
    [...value].some(
        (character) => character.charCodeAt(0) <= 0x20 || character.charCodeAt(0) === 0x7f,
    );

export function safeNext(value: string | null): string | null {
    if (
        !value ||
        !value.startsWith("/") ||
        value.startsWith("//") ||
        value.includes("\\") ||
        unsafeInNext(value)
    )
        return null;
    return value;
}

// A path segment long and opaque enough to be an id or a credential: an
// invitation token, a cuid. The API masks its log lines the same way, in
// apps/api/src/logging.ts.
const OPAQUE_WITH_SUFFIX = /^[A-Za-z0-9_-]{20,}(?=(\.[A-Za-z0-9]+)?$)/;

// A URL as the server may log it: no query string, since reset links carry
// their token there, and every opaque segment masked, since invitation links
// carry theirs in the path. See documentation/privacy-promises.md.
export function logPath(url: string): string {
    const path = url.split("?")[0] ?? "";
    return (
        path
            .split("/")
            // The token is masked even with a suffix after it: React Router posts a
            // page's forms to its path plus ".data", which would otherwise carry an
            // invitation or confirmation token into the log whole (review I4).
            .map((segment) => segment.replace(OPAQUE_WITH_SUFFIX, ":id"))
            .join("/")
    );
}
