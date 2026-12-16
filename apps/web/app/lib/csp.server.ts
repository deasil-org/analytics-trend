import { randomBytes } from "node:crypto";
import type { WebPlugin } from "./plugins.tsx";

// The approval page alone may post to where an app asked
// to be sent back: Chrome applies form-action to the redirect that follows a
// form post, and that redirect leaves the site, to an https address or to the
// person's own computer. Nothing else on the site may.
const APPROVAL_PATH = "/oauth/authorize";
const APPROVAL_FORM_ACTION =
    "form-action 'self' https: http://localhost:* http://127.0.0.1:* http://[::1]:*";

// A plug-in page may also post to the other sites it names (WebPlugin
// formActions), such as a payment provider's checkout, and only to an exact
// https origin: a scheme, a wildcard, a path or a keyword would open the page
// to far more than the one site it needs.
const HTTPS_ORIGIN = /^https:\/\/[a-z0-9-]+(\.[a-z0-9-]+)+(:\d+)?$/i;

function pluginFormAction(
    path: string | undefined,
    plugins: readonly Pick<WebPlugin, "formActions">[],
): string | null {
    if (path === undefined) return null;
    const page = path.replace(/(.)\/+$/, "$1");
    const origins = plugins
        .flatMap((plugin) => plugin.formActions ?? [])
        .filter((entry) => entry.path === page)
        .flatMap((entry) => entry.origins)
        .filter((origin) => HTTPS_ORIGIN.test(origin));
    return origins.length > 0 ? ["form-action 'self'", ...new Set(origins)].join(" ") : null;
}

// Pages load their scripts, styles, fonts, images, video and connections from
// AnalyticsTrend and nowhere else, so an injected tag cannot pull in
// another site's code or content. Inline scripts run only with this request's
// nonce, which entry.server.tsx mints and puts on every script it renders.
export function contentSecurityPolicy(
    nonce: string,
    path?: string,
    plugins: readonly Pick<WebPlugin, "formActions">[] = [],
): string {
    return [
        "default-src 'self'",
        `script-src 'self' 'nonce-${nonce}'`,
        // Stylesheets from the site itself, and a <style> element only with this
        // request's nonce: React Aria adds two at runtime and reads the nonce from
        // <meta property="csp-nonce"> (root.tsx). Only our own code knows it.
        `style-src 'self' 'nonce-${nonce}'`,
        // style="…" attributes: server-rendered React Aria positioning needs them.
        "style-src-attr 'unsafe-inline'",
        "img-src 'self' data:",
        "font-src 'self'",
        "media-src 'self'",
        "connect-src 'self'",
        "worker-src 'self'",
        "manifest-src 'self'",
        "object-src 'none'",
        "frame-src 'none'",
        // Nobody may frame the dashboard, which is how clickjacking works.
        "frame-ancestors 'none'",
        "base-uri 'self'",
        path === APPROVAL_PATH
            ? APPROVAL_FORM_ACTION
            : (pluginFormAction(path, plugins) ?? "form-action 'self'"),
        "upgrade-insecure-requests",
    ].join("; ");
}

/** 16 random bytes, fresh for every request, so a nonce cannot be guessed or reused. */
export function newNonce(): string {
    return randomBytes(16).toString("base64");
}
