import { describe, expect, it } from "vitest";
import { logPath, requestUrl, safeNext } from "./url.ts";

describe("requestUrl", () => {
    it("uses the forwarded protocol when a proxy set one", () => {
        // Caddy terminates TLS and proxies onward over plain HTTP, so the
        // connection this server sees is always http. React Router's CSRF check
        // compares this URL's origin against the browser's Origin header, which
        // says https — and a mismatch 400s every form submission in production
        // while every local test passes. This exact bug has shipped before.
        const url = requestUrl({
            headers: { "x-forwarded-proto": "https", host: "analyticstrend.com" },
            protocol: "http",
            rawUrl: "/dashboard",
        });

        expect(url).toBe("https://analyticstrend.com/dashboard");
    });

    it("takes the first entry when a chain of proxies appended several", () => {
        const url = requestUrl({
            headers: { "x-forwarded-proto": "https, http", host: "analyticstrend.com" },
            protocol: "http",
            rawUrl: "/",
        });

        expect(url).toBe("https://analyticstrend.com/");
    });

    it("falls back to the connection protocol with no proxy in front", () => {
        const url = requestUrl({
            headers: { host: "localhost:3000" },
            protocol: "http",
            rawUrl: "/",
        });

        expect(url).toBe("http://localhost:3000/");
    });

    it("ignores a header that arrived as an array rather than a string", () => {
        // Node surfaces a repeated header as an array. Reading .split off that
        // would throw inside the request path, taking down every page rather than
        // one request.
        const url = requestUrl({
            headers: { "x-forwarded-proto": ["https", "http"], host: "analyticstrend.com" },
            protocol: "http",
            rawUrl: "/",
        });

        expect(url).toBe("http://analyticstrend.com/");
    });
});

describe("safeNext", () => {
    // A browser drops a tab or a newline from an address before reading it, so
    // "/\t/evil.example" becomes "//evil.example": another site.
    it("drops a next holding a control character or a space", () => {
        for (const value of ["/\t/evil.example", "/\n/x", "/ x", "/\x7f", "/\x00", "/a\rb"]) {
            expect(safeNext(value), JSON.stringify(value)).toBeNull();
        }
    });

    it("keeps a path on this site", () => {
        expect(safeNext("/invitations/abc")).toBe("/invitations/abc");
    });

    it("drops anything that could leave the site", () => {
        // "/\\evil.example" is a backslash, which some browsers read as a slash.
        for (const value of [
            "//evil.example",
            "https://evil.example",
            "/\\evil.example",
            "evil",
            "",
            null,
        ]) {
            expect(safeNext(value)).toBeNull();
        }
    });
});

describe("logPath", () => {
    it("masks an unsubscribe token whole, including the -_ a signature can hold", () => {
        const token =
            "WyJjbXV5cmVvaWUwMDAxMzRuZTQ5OGN5bnc2IiwiY211eXJlb2hzMDAwMDM0bmU4N2o1Y3FpbSIsIm5vLWV2ZW50cyJd-4LEoZHVIjWd4f5A9cLzAklUf_kRpl3zfxSL5IlWVZI";
        expect(logPath(`/unsubscribe/${token}`)).toBe("/unsubscribe/:id");
        expect(logPath(`/unsubscribe/${token}.data`)).toBe("/unsubscribe/:id.data");
    });

    it("drops the query and masks tokens and ids, so a log never holds a credential", () => {
        expect(logPath("/invitations/Zx9_abcDEFghiJKLmnoPQRstuVWXyz0123456789ab")).toBe(
            "/invitations/:id",
        );
        expect(logPath("/reset-password?token=abc123")).toBe("/reset-password");
        expect(logPath("/confirm-email/" + "Zx9_abcDEFghiJKLmnoPQRstuVWXyz0123456789ab")).toBe(
            "/confirm-email/:id",
        );
        expect(logPath("/projects/cm8x2k1ab0001xyz7qrs3t9vw/sources?range=7")).toBe(
            "/projects/:id/sources",
        );
        expect(logPath("/pricing")).toBe("/pricing");
    });

    // React Router posts a form on a page to the same path plus ".data". The
    // token is then not the whole segment, and must still be masked (review I4).
    it("masks a token that React Router has given a .data suffix", () => {
        expect(logPath("/confirm-email/Zx9_abcDEFghiJKLmnoPQRstuVWXyz0123456789ab.data")).toBe(
            "/confirm-email/:id.data",
        );
        expect(logPath("/invitations/Zx9_abcDEFghiJKLmnoPQRstuVWXyz0123456789ab.data?index")).toBe(
            "/invitations/:id.data",
        );
    });
});
