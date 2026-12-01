import { describe, expect, it } from "vitest";
import { entryForKey, isAllowed, originKey, parseEntry } from "./origin.ts";

// A project may list who can send it events.

const ID = "abcdefghijklmnopabcdefghijklmnop";
const web = (allowedOrigins: string[]) => ({
    kind: "web",
    allowedOrigins,
    allowAnyFirefoxSafari: true,
});
const ext = (allowedOrigins: string[], allowAnyFirefoxSafari = true) => ({
    kind: "extension",
    allowedOrigins,
    allowAnyFirefoxSafari,
});
const appKind = (allowedOrigins: string[]) => ({
    kind: "app",
    allowedOrigins,
    allowAnyFirefoxSafari: false,
});

describe("originKey", () => {
    it("reduces an origin to what a list matches", () => {
        expect(originKey("https://www.Example.com:8443")).toBe("www.example.com");
        expect(originKey("http://example.com.")).toBe("example.com");
        expect(originKey(`chrome-extension://${ID}`)).toBe(`chrome-extension://${ID}`);
        expect(originKey("moz-extension://0b5e0c1e-1111-2222-3333-444455556666")).toBe(
            "moz-extension",
        );
        expect(originKey("safari-web-extension://ABCD")).toBe("safari-web-extension");
        expect(originKey("http://[::1]:3000")).toBe("[::1]");
    });

    it("calls anything without a usable origin (none)", () => {
        expect(originKey(undefined)).toBe("(none)");
        expect(originKey("null")).toBe("(none)");
        expect(originKey("not a url")).toBe("(none)");
        expect(originKey("file:///home/me/page.html")).toBe("(none)");
        expect(originKey(["https://a.test", "https://b.test"])).toBe("(none)");
    });

    it("keeps an absurdly long host to 253 characters", () => {
        expect(
            originKey(
                `https://${"a".repeat(60)}.${"b".repeat(60)}.${"c".repeat(60)}.${"d".repeat(60)}.${"e".repeat(60)}.test`,
            ).length,
        ).toBeLessThanOrEqual(253);
    });
});

describe("isAllowed", () => {
    it("allows everything when the list is empty", () => {
        expect(isAllowed("(none)", web([]))).toBe(true);
        expect(isAllowed("evil.test", web([]))).toBe(true);
    });

    it("matches a web host exactly, and a wildcard on subdomains only", () => {
        expect(isAllowed("example.com", web(["example.com"]))).toBe(true);
        expect(isAllowed("www.example.com", web(["example.com"]))).toBe(false);
        expect(isAllowed("www.example.com", web(["*.example.com"]))).toBe(true);
        expect(isAllowed("a.b.example.com", web(["*.example.com"]))).toBe(true);
        expect(isAllowed("example.com", web(["*.example.com"]))).toBe(false);
        expect(isAllowed("badexample.com", web(["*.example.com"]))).toBe(false);
    });

    it("refuses no origin, and an extension origin, when a web list exists", () => {
        expect(isAllowed("(none)", web(["example.com"]))).toBe(false);
        expect(isAllowed(`chrome-extension://${ID}`, web([ID]))).toBe(false);
        expect(isAllowed("moz-extension", web(["example.com"]))).toBe(false);
    });

    it("matches a Chrome or Edge ID, and Firefox and Safari by the checkbox", () => {
        expect(isAllowed(`chrome-extension://${ID}`, ext([ID]))).toBe(true);
        expect(isAllowed("chrome-extension://pppppppppppppppppppppppppppppppp", ext([ID]))).toBe(
            false,
        );
        expect(isAllowed("moz-extension", ext([ID]))).toBe(true);
        expect(isAllowed("safari-web-extension", ext([ID], false))).toBe(false);
        expect(isAllowed("example.com", ext([ID]))).toBe(false);
    });
});

describe("isAllowed for an App project", () => {
    // Its write key is its credential: a mobile app or a server sends no
    // Origin, and a Tauri webview its own scheme.
    it("allows every origin, whatever list the row holds", () => {
        for (const key of [
            "(none)",
            "tauri",
            "example.com",
            "elsewhere.example",
            `chrome-extension://${ID}`,
        ]) {
            expect(isAllowed(key, appKind(["example.com"]))).toBe(true);
        }
    });
});

describe("parseEntry", () => {
    it("normalises a hostname, and refuses what is not one", () => {
        expect(parseEntry("web", "  WWW.Example.com ")).toEqual({
            ok: true,
            value: "www.example.com",
        });
        expect(parseEntry("web", "example.com.")).toEqual({ ok: true, value: "example.com" });
        expect(parseEntry("web", "*.example.com")).toEqual({ ok: true, value: "*.example.com" });
        expect(parseEntry("web", "localhost")).toEqual({ ok: true, value: "localhost" });
        expect(parseEntry("web", "https://example.com/path")).toEqual({
            ok: true,
            value: "example.com",
        });
        expect(parseEntry("web", "exa mple.com")).toEqual({
            ok: false,
            error: "originDomainRule",
            params: { entry: "exa mple.com" },
        });
        expect(parseEntry("web", "*.com")).toEqual({
            ok: false,
            error: "originWildcard",
            params: { entry: "*.com" },
        });
        expect(parseEntry("web", "")).toMatchObject({ ok: false });
    });

    it("takes an extension ID, and refuses anything else", () => {
        expect(parseEntry("extension", ID.toUpperCase())).toEqual({ ok: true, value: ID });
        expect(parseEntry("extension", `chrome-extension://${ID}/`)).toEqual({
            ok: true,
            value: ID,
        });
        expect(parseEntry("extension", "example.com")).toEqual({
            ok: false,
            error: "originExtensionId",
            params: { entry: "example.com" },
        });
    });
});

describe("entryForKey", () => {
    it("gives the entry that would allow a seen origin, or null", () => {
        expect(entryForKey("web", "www.example.com")).toBe("www.example.com");
        expect(entryForKey("extension", `chrome-extension://${ID}`)).toBe(ID);
        expect(entryForKey("extension", "moz-extension")).toBeNull();
        expect(entryForKey("web", "(none)")).toBeNull();
        expect(entryForKey("web", "(other)")).toBeNull();
        expect(entryForKey("web", `chrome-extension://${ID}`)).toBeNull();
    });
});
