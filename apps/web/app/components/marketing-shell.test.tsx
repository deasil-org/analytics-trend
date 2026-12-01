import { readFileSync } from "node:fs";
import { join } from "node:path";
import { screen, within, waitFor } from "@testing-library/react";
import { userEvent } from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { expectNoAxeViolations } from "../lib/axe.ts";
import { renderRoute } from "../lib/render.tsx";
import { DOCS_URL } from "../lib/seo.ts";
import { MarketingShell } from "./marketing-shell.tsx";
import { LOCALES } from "../i18n/locales.ts";
import { allMessages } from "../i18n/messages.server.ts";

describe("the marketing header", () => {
    it("links the site's sections in the screens' order", () => {
        renderRoute(<MarketingShell>x</MarketingShell>);
        const nav = within(screen.getByRole("navigation", { name: "Main" }));
        expect(
            nav.getAllByRole("link").map((link) => [link.textContent, link.getAttribute("href")]),
        ).toEqual([
            ["Features", "/#features"],
            ["Live demo", "/demo"],
            ["Docs", DOCS_URL],
            ["Pricing", "/pricing"],
            ["Articles", `${DOCS_URL}articles/`],
        ]);
    });

    it("marks the current page's link", () => {
        renderRoute(<MarketingShell current="pricing">x</MarketingShell>);
        const nav = within(screen.getByRole("navigation", { name: "Main" }));
        expect(nav.getByRole("link", { name: "Pricing" })).toHaveAttribute("aria-current", "page");
        expect(nav.getByRole("link", { name: "Docs" })).not.toHaveAttribute("aria-current");
    });

    it("offers the theme, the language, signing in and getting started", () => {
        renderRoute(<MarketingShell>x</MarketingShell>);
        const header = within(screen.getByRole("banner"));
        expect(header.getByRole("button", { name: "Colour theme" })).toBeTruthy();
        // Every public page has its translations, so the selector works here.
        expect(header.getByRole("button", { name: "Language: English" })).not.toHaveAttribute(
            "aria-disabled",
        );
        expect(header.getByRole("link", { name: "Sign in" })).toHaveAttribute("href", "/login");
        expect(header.getByRole("link", { name: "Get started" })).toHaveAttribute(
            "href",
            "/signup",
        );
    });

    // On a phone the header keeps one row (mobile design, site-07): the links
    // and controls open from a Menu button instead of stacking under the logo.
    it("opens the links and the controls from a Menu button", async () => {
        renderRoute(<MarketingShell current="pricing">x</MarketingShell>);
        await userEvent.click(
            within(screen.getByRole("banner")).getByRole("button", { name: "Menu" }),
        );
        const menu = within(screen.getByRole("dialog", { name: "Menu" }));
        const nav = within(menu.getByRole("navigation", { name: "Main" }));
        expect(nav.getAllByRole("link").map((link) => link.textContent)).toEqual([
            "Features",
            "Live demo",
            "Docs",
            "Pricing",
            "Articles",
        ]);
        expect(nav.getByRole("link", { name: "Pricing" })).toHaveAttribute("aria-current", "page");
        expect(menu.getByRole("button", { name: "Colour theme" })).toBeTruthy();
        expect(menu.getByRole("button", { name: "Language: English" })).not.toHaveAttribute(
            "aria-disabled",
        );
        expect(menu.getByRole("link", { name: "Sign in" })).toHaveAttribute("href", "/login");
        expect(menu.getByRole("link", { name: "Get started" })).toHaveAttribute("href", "/signup");
        // The library's drawer draws its own Close, named in the active language.
        await userEvent.click(menu.getByRole("button", { name: "Close" }));
        await waitFor(() => expect(screen.queryByRole("dialog", { name: "Menu" })).toBeNull());
    });

    it("holds plain content in the page container, and bands as they are", () => {
        const { unmount } = renderRoute(<MarketingShell>x</MarketingShell>);
        expect(screen.getByRole("main").firstElementChild).toHaveClass("page");
        unmount();
        renderRoute(
            <MarketingShell bands>
                <section>band</section>
            </MarketingShell>,
        );
        expect(screen.getByRole("main").firstElementChild?.tagName).toBe("SECTION");
    });
});

describe("the marketing footer", () => {
    it("says who runs the service, and credits the location database", () => {
        renderRoute(<MarketingShell>x</MarketingShell>);
        const footer = within(screen.getByRole("contentinfo"));
        const owner = footer.getByText(
            (_, element) => element?.textContent === "AnalyticsTrend is a service owned by Deasil.",
        );
        expect(within(owner).getByRole("link", { name: "Deasil" })).toHaveAttribute(
            "href",
            "https://deasil.dev",
        );
        expect(footer.getByText(/^© \d{4} Deasil$/)).toBeTruthy();
        expect(footer.getByRole("link", { name: "DB-IP" })).toHaveAttribute(
            "href",
            "https://db-ip.com",
        );
    });

    it("carries the privacy position on every page", () => {
        renderRoute(<MarketingShell>x</MarketingShell>);
        expect(screen.getByRole("contentinfo").textContent).toMatch(
            /No cookies, no fingerprinting, no IP addresses kept/,
        );
    });

    it("lists the product, developer and legal pages in three columns", () => {
        renderRoute(<MarketingShell>x</MarketingShell>);
        const column = (name: string) =>
            within(screen.getByRole("navigation", { name }))
                .getAllByRole("link")
                .map((link) => link.textContent);
        expect(column("Product")).toEqual([
            "Features",
            "Pricing",
            "Live demo",
            "Articles",
            "Store disclosure helper",
        ]);
        expect(column("Developers")).toEqual([
            "Docs",
            "Website guide",
            "Browser extension guide",
            "App guide",
            "Collector API",
            "Connect an AI assistant",
            "Store-policy notes",
        ]);
        expect(column("Legal")).toEqual(["Terms", "Privacy", "DPA", "Refunds"]);
    });

    it("has no accessibility violations", async () => {
        const { container } = renderRoute(<MarketingShell current="pricing">x</MarketingShell>);
        await expectNoAxeViolations(container);
    });
});

// The shell in each language, linking within it.
describe.each(LOCALES)("the shell in %s", (locale) => {
    const prefix = locale === "en" ? "/" : `/${locale}/`;
    // Pages only English has yet: the demo, until release 2.
    const englishOnly = ["/demo"];

    it("links the site's own pages in the same language", () => {
        const { container } = renderRoute(<MarketingShell>x</MarketingShell>, {
            locale,
            path: prefix,
        });
        const own = [...container.querySelectorAll("a[href^='/']")].map((link) =>
            link.getAttribute("href")!,
        );
        expect(own.length).toBeGreaterThan(5);
        for (const href of own) {
            if (englishOnly.includes(href)) continue;
            expect(href.startsWith(prefix), href).toBe(true);
        }
    });

    it("names its header links and controls in that language", () => {
        renderRoute(<MarketingShell>x</MarketingShell>, { locale, path: prefix });
        const t = allMessages(locale).common!;
        const header = within(screen.getByRole("banner"));
        expect(header.getByRole("link", { name: t.pricing })).toBeTruthy();
        expect(header.getByRole("link", { name: t.signIn })).toBeTruthy();
        expect(header.getByRole("button", { name: t.colourTheme })).toBeTruthy();
        expect(screen.getByRole("link", { name: t.skipToContent })).toBeTruthy();
    });

    // Where the company and the data are is said in the legal pages, never in
    // the footer, in any language.
    it("never names Canada in the footer", () => {
        renderRoute(<MarketingShell>x</MarketingShell>, { locale, path: prefix });
        expect(screen.getByRole("contentinfo").textContent).not.toMatch(/Canada|Canadá|Kanada/);
    });

    it("has no accessibility violations", async () => {
        const { container } = renderRoute(<MarketingShell>x</MarketingShell>, {
            locale,
            path: prefix,
        });
        await expectNoAxeViolations(container);
    });
});

// A language whose header links are longer than English's needs its own
// width for the menu layout, or its links wrap to a second row first
// (styles/marketing.css). Measured, not computed, so this only checks that
// every language has one.
describe("the header's widths", () => {
    it("give every translated language its own switch to the menu layout", () => {
        const css = readFileSync(
            join(import.meta.dirname, "..", "styles", "marketing.css"),
            "utf8",
        );
        for (const locale of LOCALES.filter((each) => each !== "en"))
            expect(css, locale).toMatch(new RegExp(`:lang\\(${locale}\\)[^{]*\\.mk-nav`));
    });
});
