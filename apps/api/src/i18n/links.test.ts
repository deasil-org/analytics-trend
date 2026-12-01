import { describe, expect, it } from "vitest";
import { EMAIL_PUBLIC_PATHS, emailLink } from "./links.ts";

// An email's links: a public page it links to opens in
// the recipient's language; the dashboard follows the login's language and
// has no prefix.

describe("emailLink", () => {
    it("puts a public page under the recipient's language", () => {
        expect(emailLink("https://a.com", "/reset-password?token=x", "fr")).toBe(
            "https://a.com/fr/reset-password?token=x",
        );
        expect(emailLink("https://a.com/", "/unsubscribe/abc", "de")).toBe(
            "https://a.com/de/unsubscribe/abc",
        );
    });

    it("leaves a dashboard page as it is", () => {
        expect(emailLink("https://a.com", "/account/members", "fr")).toBe(
            "https://a.com/account/members",
        );
        expect(emailLink("https://a.com", "/projects/p1", "pt")).toBe("https://a.com/projects/p1");
    });

    it("gives English the links it always had", () => {
        for (const path of [
            "/reset-password?token=x",
            "/confirm-email/t",
            "/unsubscribe/t",
            "/invitations/t",
            "/two-factor-reset/t",
            "/login",
            "/account",
        ]) {
            expect(emailLink("https://a.com/", path, "en")).toBe(`https://a.com${path}`);
        }
    });

    it("knows the public pages an email links to", () => {
        expect(EMAIL_PUBLIC_PATHS).toEqual([
            "/reset-password",
            "/confirm-email",
            "/unsubscribe/",
            "/invitations/",
            "/two-factor-reset/",
            "/login",
        ]);
    });
});
