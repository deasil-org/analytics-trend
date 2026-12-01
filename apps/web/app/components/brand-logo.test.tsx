import { readFileSync } from "node:fs";
import { join } from "node:path";
import { screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { renderRoute } from "../lib/render.tsx";
import { SiteProvider, type SiteInfo } from "../lib/site.tsx";
import { SELF_HOSTED_SITE } from "../lib/test-fixtures.ts";
import { AuthShell } from "./auth-shell.tsx";
import { BrandLogo, PoweredBy } from "./brand-logo.tsx";

// A self-hosted copy shows its own logo where ours would be, and links back to
// analyticstrend.com from every page's foot. analyticstrend.com shows neither.

const branded = (brand: Partial<NonNullable<SiteInfo["brand"]>>): SiteInfo => ({
    ...SELF_HOSTED_SITE,
    brand: { logo: null, logoDark: null, light: null, dark: null, ...brand },
});

const inSite = (site: SiteInfo | null, element: React.ReactElement) =>
    renderRoute(site ? <SiteProvider site={site}>{element}</SiteProvider> : element);

describe("BrandLogo", () => {
    it("is our mark on analyticstrend.com, and on a copy that set no logo", () => {
        expect(inSite(null, <BrandLogo />).container.querySelector("svg.logo-mark")).not.toBeNull();
        expect(
            inSite(SELF_HOSTED_SITE, <BrandLogo />).container.querySelector("svg.logo-mark"),
        ).not.toBeNull();
    });

    it("is the host's logo, named for the organisation", () => {
        inSite(branded({ logo: "/api/brand/logo" }), <BrandLogo />);
        const image = screen.getByRole("img", { name: "Example Org" });
        expect(image.getAttribute("src")).toBe("/api/brand/logo");
    });

    // The dashboard's own theme choice decides, as it does for every colour
    // (tokens.css): a dark theme chosen on a light system shows the dark logo.
    it("shows the dark logo in the dark theme, chosen or followed", () => {
        const { container } = inSite(
            branded({ logo: "/api/brand/logo", logoDark: "/api/brand/logo-dark" }),
            <BrandLogo />,
        );
        expect(container.querySelector("img.brand-logo-light")?.getAttribute("src")).toBe(
            "/api/brand/logo",
        );
        expect(container.querySelector("img.brand-logo-dark")?.getAttribute("src")).toBe(
            "/api/brand/logo-dark",
        );
        const css = readFileSync(join(import.meta.dirname, "logo.css"), "utf8");
        expect(css).toContain(':root[data-theme="dark"] .brand-logo-light');
        expect(css).toContain(':root[data-theme="light"] .brand-logo-dark');
        const followed = css.slice(css.indexOf("@media (prefers-color-scheme: dark)"));
        expect(followed).toContain(":root:not([data-theme]) .brand-logo-light");
    });
});

describe("PoweredBy", () => {
    it("links a self-hosted copy back to analyticstrend.com", () => {
        inSite(SELF_HOSTED_SITE, <PoweredBy />);
        const link = screen.getByRole("link", { name: "AnalyticsTrend" });
        expect(link.getAttribute("href")).toBe("https://analyticstrend.com");
        expect(link.closest("p")?.textContent).toBe("Powered by AnalyticsTrend");
    });

    it("is not on analyticstrend.com", () => {
        expect(inSite(null, <PoweredBy />).container.textContent).toBe("");
    });
});

describe("AuthShell on a self-hosted copy", () => {
    it("links back to analyticstrend.com, and names neither Deasil nor our terms", () => {
        const { container } = inSite(SELF_HOSTED_SITE, <AuthShell title="Sign in">form</AuthShell>);
        const foot = container.querySelector(".auth-foot")!;
        expect(
            within(foot as HTMLElement)
                .getByRole("link", { name: "AnalyticsTrend" })
                .getAttribute("href"),
        ).toBe("https://analyticstrend.com");
        expect(foot.textContent).not.toContain("Deasil");
        expect(foot.querySelector('a[href="/terms"]')).toBeNull();
    });

    it("links the host's own terms when it set them", () => {
        const { container } = inSite(
            {
                ...SELF_HOSTED_SITE,
                terms: {
                    terms: "https://example.org/terms",
                    privacy: "https://example.org/privacy",
                },
            },
            <AuthShell title="Sign in">form</AuthShell>,
        );
        const foot = container.querySelector(".auth-foot")!;
        expect(foot.querySelector('a[href="https://example.org/terms"]')).not.toBeNull();
        expect(foot.querySelector('a[href="https://example.org/privacy"]')).not.toBeNull();
    });

    it("is unchanged on analyticstrend.com", () => {
        const { container } = inSite(null, <AuthShell title="Sign in">form</AuthShell>);
        const foot = container.querySelector(".auth-foot")!;
        expect(foot.textContent).toContain("Deasil");
        expect(foot.querySelector('a[href="/terms"]')).not.toBeNull();
        expect(foot.textContent).not.toContain("Powered by");
    });
});
