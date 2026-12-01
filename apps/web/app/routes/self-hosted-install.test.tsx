import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { InstallWith, SetupGuide, snippetFor } from "../components/install-snippet.tsx";
import { APP_LANGUAGES } from "../lib/app-snippets.ts";
import { renderRoute } from "../lib/render.tsx";
import { scriptTag } from "../lib/script-tag.ts";
import { SiteProvider, type SiteInfo } from "../lib/site.tsx";
import { NOW, SELF_HOSTED_SITE, SITE } from "../lib/test-fixtures.ts";
import { SignupForm } from "./signup.tsx";
import { LoginForm } from "./login.tsx";

// Signing up to, and installing against, a self-hosted copy: its setup code
// or its closed door, its host's terms or its host's name, and snippets that
// send to the copy, never to analyticstrend.com.

const COPY = "https://analytics.example.org";
const KEY = "wk_test";
const inSite = (site: SiteInfo | null, element: React.ReactElement) =>
    renderRoute(site ? <SiteProvider site={site}>{element}</SiteProvider> : element);

describe("signup on a self-hosted copy", () => {
    it("asks for the setup code, and says where it is", () => {
        inSite(SELF_HOSTED_SITE, <SignupForm error={null} inviteRequired gate="setup" />);
        expect(screen.getByLabelText(/Setup code/)).toBeTruthy();
        expect(document.body.textContent).toContain(
            "The server printed it in its log when it started.",
        );
    });

    it("is closed once the copy has a login", () => {
        inSite(SELF_HOSTED_SITE, <SignupForm error={null} inviteRequired={false} gate="closed" />);
        expect(document.body.textContent).toContain(
            "Signing up is closed here. Ask an admin of your team for an invitation.",
        );
        expect(screen.queryByRole("button", { name: "Create account" })).toBeNull();
    });

    it("accepts the host's own terms when it set them", () => {
        const { container } = inSite(
            {
                ...SELF_HOSTED_SITE,
                terms: {
                    terms: "https://example.org/terms",
                    privacy: "https://example.org/privacy",
                },
            },
            <SignupForm error={null} inviteRequired gate="setup" />,
        );
        const form = container.querySelector("form")!;
        expect(form.querySelector('a[href="https://example.org/terms"]')).not.toBeNull();
        expect(form.querySelector('a[href="https://example.org/privacy"]')).not.toBeNull();
        expect(form.querySelector('a[href="/terms"]')).toBeNull();
    });

    it("names who runs it when the host set no terms", () => {
        const { container } = inSite(
            SELF_HOSTED_SITE,
            <SignupForm error={null} inviteRequired gate="setup" />,
        );
        const form = container.querySelector("form")!;
        expect(form.textContent).toContain(
            "This copy of AnalyticsTrend is run by Example Org, which is responsible for your data.",
        );
        expect(form.querySelector('a[href="/terms"]')).toBeNull();
    });

    it("offers no product news, which nobody here sends", () => {
        inSite(SELF_HOSTED_SITE, <SignupForm error={null} inviteRequired gate="setup" />);
        expect(screen.queryByRole("checkbox", { name: /product news/ })).toBeNull();
    });

    it("is unchanged on analyticstrend.com", () => {
        const { container } = inSite(
            null,
            <SignupForm error={null} inviteRequired gate="invite" />,
        );
        expect(screen.getByLabelText(/Invite code/)).toBeTruthy();
        expect(container.querySelector('form a[href="/terms"]')).not.toBeNull();
        expect(screen.getByRole("checkbox", { name: /product news/ })).toBeTruthy();
    });
});

describe("snippets point at the copy", () => {
    it("adds the copy's address to the script tag, and nothing on analyticstrend.com", () => {
        expect(scriptTag(KEY, COPY)).toContain(`data-endpoint="${COPY}"`);
        expect(scriptTag(KEY)).not.toContain("data-endpoint");
    });

    it("passes the address to the npm SDKs", () => {
        expect(snippetFor("web", KEY, COPY)).toContain(`endpoint: "${COPY}"`);
        expect(snippetFor("extension", KEY, COPY)).toContain(`endpoint: "${COPY}"`);
        expect(snippetFor("web", KEY)).not.toContain("endpoint");
    });

    it("sends every app language's request to the copy's collector", () => {
        for (const language of APP_LANGUAGES) {
            const code = language.snippet(KEY, COPY);
            expect(code, language.id).toContain(`${COPY}/v1/collect`);
            expect(code, language.id).not.toContain("analyticstrend.com");
            expect(language.snippet(KEY), language.id).toContain(
                "https://analyticstrend.com/v1/collect",
            );
        }
    });

    it("shows the script tag with the copy's address on Setup", () => {
        const { container } = inSite(
            { ...SELF_HOSTED_SITE, address: COPY },
            <SetupGuide
                project={SITE}
                writeKey={KEY}
                now={NOW}
                install="script"
                tabHref={(each) => `?install=${each}`}
            />,
        );
        expect(container.textContent).toContain(`data-endpoint="${COPY}"`);
    });

    it("offers no WordPress, Tag Manager or Webflow, which send to analyticstrend.com", () => {
        inSite(
            SELF_HOSTED_SITE,
            <InstallWith install="npm" tabHref={(each) => `?install=${each}`} />,
        );
        for (const name of ["WordPress", "Google Tag Manager", "Webflow"])
            expect(screen.queryByRole("link", { name })).toBeNull();
        expect(screen.getByRole("link", { name: "Ghost" })).toBeTruthy();
    });

    it("falls back to npm when a self-hosted Setup is opened on a hidden tab", () => {
        const { container } = inSite(
            { ...SELF_HOSTED_SITE, address: COPY },
            <SetupGuide
                project={SITE}
                writeKey={KEY}
                now={NOW}
                install="wordpress"
                tabHref={(each) => `?install=${each}`}
            />,
        );
        expect(container.textContent).not.toContain("WordPress");
        expect(container.textContent).toContain(`endpoint: "${COPY}"`);
    });
});

describe("signing in to a self-hosted copy", () => {
    it("offers no account to create: people join by invitation", () => {
        inSite(SELF_HOSTED_SITE, <LoginForm error={null} />);
        expect(screen.queryByRole("link", { name: /Create an account/i })).toBeNull();
        expect(document.querySelector('a[href="/signup"]')).toBeNull();
    });

    it("still offers one on analyticstrend.com", () => {
        inSite(null, <LoginForm error={null} />);
        expect(document.querySelector('a[href="/signup"]')).not.toBeNull();
    });
});
