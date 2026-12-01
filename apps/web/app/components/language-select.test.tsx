import { screen, within } from "@testing-library/react";
import { userEvent } from "@testing-library/user-event";
import { render } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import { withMessages } from "../lib/render.tsx";
import { LANGUAGE_STORAGE_KEY } from "../i18n/landing.ts";
import { expectNoAxeViolations } from "../lib/axe.ts";
import { renderRoute } from "../lib/render.tsx";
import { LanguageSelect } from "./language-select.tsx";

afterEach(() => localStorage.clear());

describe("LanguageSelect on a page every language has", () => {
    it("says the language in use", () => {
        renderRoute(<LanguageSelect />, { path: "/fr/pricing", locale: "fr" });
        const control = screen.getByRole("button", { name: "Langue : Français" });
        expect(control.textContent).toContain("FR");
        expect(control).not.toHaveAttribute("aria-disabled");
    });

    // The same page in each language, its query and fragment kept, each name
    // written in its own language and marked as such for screen readers.
    it("offers the same page in each language", async () => {
        renderRoute(<LanguageSelect />, { path: "/pricing?utm_source=x#faq" });
        await userEvent.click(screen.getByRole("button", { name: "Language: English" }));
        const menu = await screen.findByRole("menu", { name: "Language: English" });
        const items = within(menu).getAllByRole("menuitem");
        expect(items.map((item) => item.textContent)).toEqual([
            "English",
            "Français",
            "Español",
            "Português",
            "Deutsch",
        ]);
        expect(items.map((item) => item.getAttribute("href"))).toEqual([
            "/pricing?utm_source=x#faq",
            "/fr/pricing?utm_source=x#faq",
            "/es/pricing?utm_source=x#faq",
            "/pt/pricing?utm_source=x#faq",
            "/de/pricing?utm_source=x#faq",
        ]);
        expect(items.map((item) => item.querySelector("[lang]")?.getAttribute("lang"))).toEqual([
            "en",
            "fr",
            "es",
            "pt",
            "de",
        ]);
    });

    it("marks the language in use", async () => {
        renderRoute(<LanguageSelect />, { path: "/de/", locale: "de" });
        await userEvent.click(screen.getByRole("button", { name: "Sprache: Deutsch" }));
        const current = within(await screen.findByRole("menu"))
            .getAllByRole("menuitem")
            .filter((item) => item.querySelector("[data-current]"));
        expect(current.map((item) => item.textContent)).toEqual(["Deutsch"]);
    });

    // Choosing keeps the choice, so the landing script never overrules it.
    it("remembers the choice", async () => {
        renderRoute(<LanguageSelect />, { path: "/pricing" });
        await userEvent.click(screen.getByRole("button", { name: "Language: English" }));
        await userEvent.click(screen.getByRole("menuitem", { name: "Deutsch" }));
        expect(localStorage.getItem(LANGUAGE_STORAGE_KEY)).toBe("de");
    });

    it("has no accessibility violations, closed or open", async () => {
        const { container } = renderRoute(<LanguageSelect />, { path: "/pricing" });
        await expectNoAxeViolations(container);
        await userEvent.click(screen.getByRole("button", { name: "Language: English" }));
        await expectNoAxeViolations(document.body);
    });
});

// The dashboard is English until release 2, so there it stays the control it
// was before there were translations.
describe("LanguageSelect on a page only English has, the operator's", () => {
    it("says the language in use and that it cannot be changed yet", () => {
        renderRoute(<LanguageSelect />, { path: "/admin/accounts" });
        const control = screen.getByRole("button", { name: "Language: English" });
        expect(control.getAttribute("aria-disabled")).toBe("true");
        expect(control.textContent).toContain("EN");
    });

    it("explains itself on keyboard focus, and offers no list", async () => {
        renderRoute(<LanguageSelect placement="sidebar" />, { path: "/admin/accounts" });
        await userEvent.tab();
        expect((await screen.findByRole("tooltip")).textContent).toBe("More languages coming soon");
        await userEvent.keyboard("{Enter}");
        expect(screen.queryByRole("listbox")).toBeNull();
        expect(screen.queryByRole("menu")).toBeNull();
    });

    it("carries its placement for the stylesheet", () => {
        const { container } = renderRoute(<LanguageSelect placement="sidebar" />, {
            path: "/admin/accounts",
        });
        expect(container.querySelector("[data-placement]")?.getAttribute("data-placement")).toBe(
            "sidebar",
        );
    });

    it("has no accessibility violations", async () => {
        const { container } = renderRoute(<LanguageSelect />, { path: "/admin/accounts" });
        await expectNoAxeViolations(container);
    });
});

describe("LanguageSelect on the dashboard", () => {
    // Signed in, the dashboard is written in the login's language, which the
    // switcher changes: no address to move to, so it
    // posts the choice and the page reloads in it.
    it("changes the login's language and remembers it in the browser", async () => {
        let chosen: string | undefined;
        const changed = vi.fn(async ({ request }: { request: Request }) => {
            chosen = String((await request.formData()).get("locale"));
            return null;
        });
        const router = createMemoryRouter(
            [
                { path: "/language", action: changed },
                {
                    path: "*",
                    element: withMessages(<LanguageSelect placement="sidebar" />, "en", "login"),
                },
            ],
            { initialEntries: ["/projects/a"] },
        );
        render(<RouterProvider router={router} />);
        await userEvent.click(screen.getByRole("button", { name: "Language: English" }));
        await userEvent.click(await screen.findByRole("menuitem", { name: "Deutsch" }));
        await vi.waitFor(() => expect(changed).toHaveBeenCalled());
        expect(chosen).toBe("de");
        expect(localStorage.getItem(LANGUAGE_STORAGE_KEY)).toBe("de");
    });
});

describe("LanguageSelect on a public page, signed in or not", () => {
    // The login, if there is one, follows the choice too; the link goes where it
    // goes either way.
    it("tells the site's language address about the choice", async () => {
        const fetch = vi.fn(async () => new Response(null, { status: 204 }));
        vi.stubGlobal("fetch", fetch);
        renderRoute(<LanguageSelect />, { path: "/pricing" });
        await userEvent.click(screen.getByRole("button", { name: "Language: English" }));
        await userEvent.click(await screen.findByRole("menuitem", { name: "Español" }));
        const [url, init] = fetch.mock.calls[0] as unknown as [string, RequestInit];
        expect(url).toBe("/language");
        expect(init.keepalive).toBe(true);
        expect(String(init.body)).toBe("locale=es");
        vi.unstubAllGlobals();
    });
});
