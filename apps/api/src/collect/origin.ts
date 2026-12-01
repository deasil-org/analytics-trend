import type { Refused } from "../i18n/locale.ts";
// Turns a request's Origin header into what a project's allowed list matches,
// and matches it. Pure, so the collector's check
// is a lookup and a comparison, and every edge case is tested here.
//
// Keys: a hostname for a web page, chrome-extension://<id> for Chrome and
// Edge (the prefix keeps an ID from ever matching a hostname entry), the
// scheme alone for Firefox and Safari, whose extension addresses are random
// on every install, and (none) when there is no usable origin.

export const MAX_ALLOWED_ORIGINS = 20;
const MAX_KEY = 253;
const EXTENSION_ID = /^[a-p]{32}$/;
const HOST_LABEL = /^[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?$/;
export const PER_INSTALL = new Set(["moz-extension", "safari-web-extension"]);

type Listing = { kind: string; allowedOrigins: string[]; allowAnyFirefoxSafari: boolean };

export function originKey(header: string | string[] | undefined): string {
    // An array is a repeated header, which no browser sends.
    if (typeof header !== "string" || header === "null") return "(none)";
    let url: URL;
    try {
        url = new URL(header);
    } catch {
        return "(none)";
    }
    const scheme = url.protocol.slice(0, -1);
    if (scheme === "http" || scheme === "https") {
        return url.hostname.toLowerCase().replace(/\.$/, "").slice(0, MAX_KEY) || "(none)";
    }
    if (scheme === "chrome-extension")
        return `chrome-extension://${url.hostname.toLowerCase()}`.slice(0, MAX_KEY);
    if (PER_INSTALL.has(scheme)) return scheme;
    return "(none)";
}

export function isAllowed(key: string, project: Listing): boolean {
    // An app has no list: a mobile app or a server sends no Origin, a Tauri
    // webview its own scheme, and the write key is the credential. A list
    // written to the row some other way is not read.
    if (project.kind === "app") return true;
    if (project.allowedOrigins.length === 0) return true;
    if (PER_INSTALL.has(key)) return project.kind === "extension" && project.allowAnyFirefoxSafari;
    if (project.kind === "extension")
        return project.allowedOrigins.some((id) => key === `chrome-extension://${id}`);
    if (key.startsWith("chrome-extension://")) return false;
    // A wildcard matches subdomains only: "*.example.com" keeps ".example.com"
    // to compare, which "example.com" itself does not end with.
    return project.allowedOrigins.some((entry) =>
        entry.startsWith("*.") ? key.endsWith(entry.slice(1)) : key === entry,
    );
}

// A refusal names the entry, so a long list is fixed without guessing.
export type Parsed = { ok: true; value: string } | ({ ok: false } & Refused);

export function parseEntry(kind: string, raw: string): Parsed {
    const params = { entry: raw.trim() };
    let value = raw.trim().toLowerCase();

    if (kind === "extension") {
        value = value.replace(/^chrome-extension:\/\//, "").replace(/\/+$/, "");
        return EXTENSION_ID.test(value)
            ? { ok: true, value }
            : { ok: false, error: "originExtensionId", params };
    }

    // Pasted from the address bar: keep the host.
    if (value.includes("://")) {
        try {
            value = new URL(value).hostname;
        } catch {
            return { ok: false, error: "originDomainRule", params };
        }
    }
    value = value.replace(/\.$/, "");

    const wildcard = value.startsWith("*.");
    const labels = (wildcard ? value.slice(2) : value).split(".");
    if (wildcard && labels.length < 2) return { ok: false, error: "originWildcard", params };
    if (
        value.length === 0 ||
        value.length > MAX_KEY ||
        !labels.every((label) => HOST_LABEL.test(label))
    ) {
        return { ok: false, error: "originDomainRule", params };
    }
    return { ok: true, value };
}

// The list entry that would let a seen origin in, for the settings page's
// Allow button, or null when no entry can (no origin, Firefox, Safari).
export function entryForKey(kind: string, key: string): string | null {
    if (kind === "extension") {
        const id = key.startsWith("chrome-extension://")
            ? key.slice("chrome-extension://".length)
            : "";
        return EXTENSION_ID.test(id) ? id : null;
    }
    if (
        key === "(none)" ||
        key === "(other)" ||
        PER_INSTALL.has(key) ||
        key.startsWith("chrome-extension://")
    )
        return null;
    return key;
}
