import { describe, expect, it } from "vitest";
import { contentSecurityPolicy, newNonce } from "./csp.server.ts";

const directives = (policy: string) =>
    Object.fromEntries(
        policy
            .split(";")
            .map((part) => part.trim().split(/\s+/))
            .map(([name, ...values]) => [name, values]),
    ) as Record<string, string[]>;

describe("contentSecurityPolicy", () => {
    it("loads nothing from any other site", () => {
        // Every source is the page's own origin, none, data: for inline images, or
        // the nonce. A host name here would be a site allowed to inject content.
        const allowed = /^('self'|'none'|data:|'nonce-[A-Za-z0-9+/=]+'|'unsafe-inline')$/;
        for (const [name, values] of Object.entries(directives(contentSecurityPolicy("abc")))) {
            for (const value of values) expect(value, name).toMatch(allowed);
        }
    });

    it("runs inline scripts only with this request's nonce", () => {
        expect(directives(contentSecurityPolicy("n0nce"))["script-src"]).toEqual([
            "'self'",
            "'nonce-n0nce'",
        ]);
    });

    it("allows style attributes, and a <style> element only with this request's nonce", () => {
        // React Aria adds two small <style> elements at runtime (touch behaviour on
        // pressable controls, and scroll locking under a drawer on iOS). It reads
        // the nonce from <meta property="csp-nonce">, so only our own code can add
        // a style element, and no other site's stylesheet can load.
        const policy = directives(contentSecurityPolicy("n"));
        expect(policy["style-src"]).toEqual(["'self'", "'nonce-n'"]);
        expect(policy["style-src-attr"]).toEqual(["'unsafe-inline'"]);
    });

    it("covers images, video, fonts, frames and connections explicitly", () => {
        const policy = directives(contentSecurityPolicy("n"));
        expect(policy["img-src"]).toEqual(["'self'", "data:"]);
        expect(policy["media-src"]).toEqual(["'self'"]);
        expect(policy["font-src"]).toEqual(["'self'"]);
        expect(policy["connect-src"]).toEqual(["'self'"]);
        expect(policy["frame-ancestors"]).toEqual(["'none'"]);
        expect(policy["object-src"]).toEqual(["'none'"]);
        expect(policy["base-uri"]).toEqual(["'self'"]);
        expect(policy["form-action"]).toEqual(["'self'"]);
    });
});

describe("newNonce", () => {
    it("is different for every request, and long enough not to guess", () => {
        const a = newNonce();
        expect(a).not.toBe(newNonce());
        expect(Buffer.from(a, "base64")).toHaveLength(16);
    });
});

describe("the approval page's form-action", () => {
    it("widens form-action on the approval page only", () => {
        const widened = directives(contentSecurityPolicy("n", "/oauth/authorize"))["form-action"];
        expect(widened).toEqual([
            "'self'",
            "https:",
            "http://localhost:*",
            "http://127.0.0.1:*",
            "http://[::1]:*",
        ]);
        for (const path of [
            undefined,
            "/",
            "/login",
            "/oauth/authorize/x",
            "/fr/oauth/authorize",
            "/account/tokens",
        ]) {
            expect(
                directives(contentSecurityPolicy("n", path))["form-action"],
                String(path),
            ).toEqual(["'self'"]);
        }
        // Everything else stays as tight as it was.
        expect(contentSecurityPolicy("n", "/oauth/authorize")).toContain(
            "upgrade-insecure-requests",
        );
        expect(directives(contentSecurityPolicy("n", "/oauth/authorize"))["connect-src"]).toEqual([
            "'self'",
        ]);
    });
});

// A plug-in's page whose form leads off the site, such as a payment
// provider's checkout: Chrome applies form-action to the redirect after the
// post, so without the provider's origin the checkout is blocked.
describe("a plug-in page's form-action", () => {
    const plugins = [
        {
            name: "billing",
            formActions: [
                {
                    path: "/account/billing",
                    origins: ["https://checkout.example.com", "https://portal.example.com"],
                },
            ],
        },
    ];

    it("lets the plug-in's page post to the origins it names, and no other page", () => {
        for (const path of ["/account/billing", "/account/billing/"]) {
            expect(
                directives(contentSecurityPolicy("n", path, plugins))["form-action"],
                path,
            ).toEqual(["'self'", "https://checkout.example.com", "https://portal.example.com"]);
        }
        for (const path of [
            undefined,
            "/",
            "/account",
            "/account/billing/x",
            "/fr/account/billing",
        ]) {
            expect(
                directives(contentSecurityPolicy("n", path, plugins))["form-action"],
                String(path),
            ).toEqual(["'self'"]);
        }
    });

    it("takes only an https origin: never a scheme, a wildcard, a path or a keyword", () => {
        const loose = [
            {
                name: "loose",
                formActions: [
                    {
                        path: "/pay",
                        origins: [
                            "https:",
                            "https://*.example.com",
                            "http://plain.example.com",
                            "https://example.com/path",
                            "'unsafe-inline'",
                            "https://ok.example.com",
                        ],
                    },
                ],
            },
        ];
        expect(directives(contentSecurityPolicy("n", "/pay", loose))["form-action"]).toEqual([
            "'self'",
            "https://ok.example.com",
        ]);
    });
});
