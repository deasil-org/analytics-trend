import type { FastifyRequest } from "fastify";

// A path segment long and opaque enough to be an id or a credential: an
// invitation token, a reset token, a cuid.
const OPAQUE_WITH_SUFFIX = /^[A-Za-z0-9_-]{20,}(?=(\.[A-Za-z0-9]+)?$)/;

// A URL as it may be logged: no query string, and every opaque segment
// masked. For requests no route matched, where there is no pattern to log.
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

// What a request log line says about the request: its method and its route,
// and nothing else. Fastify's default also records the connecting address,
// which on a server with no proxy in front is the visitor's own, and the full
// URL, which carries invitation tokens and whatever a query string holds.
// Headers were never logged and must not start to be: the User-Agent and
// X-Forwarded-For live there. See documentation/privacy-promises.md.
export function loggerOptions(stream?: NodeJS.WritableStream) {
    return {
        ...(stream ? { stream } : {}),
        serializers: {
            req: (request: FastifyRequest) => ({
                method: request.method,
                url: request.routeOptions?.url ?? logPath(request.url),
            }),
        },
    };
}
