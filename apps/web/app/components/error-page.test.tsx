import { render, screen } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router";
import { describe, expect, it } from "vitest";
import { expectNoAxeViolations } from "../lib/axe.ts";
import { renderRoute } from "../lib/render.tsx";
import { ErrorBoundary } from "../root.tsx";
import { loader as notFound } from "../routes/not-found.tsx";
import { ErrorPage } from "./error-page.tsx";
import { LOCALES } from "../i18n/locales.ts";
import { allMessages } from "../i18n/messages.server.ts";
import { SiteProvider } from "../lib/site.tsx";
import { SELF_HOSTED_SITE } from "../lib/test-fixtures.ts";

// The site's own 404 and error pages, in the docs' 404 layout: the code, a
// title, a divider, a line, and the way home.

// A self-hosted copy is its host's, not Deasil's: its error pages carry no
// Deasil address and no link to analyticstrend.com's marketing pages, only
// "Powered by AnalyticsTrend".
describe("ErrorPage on a self-hosted copy", () => {
    it("names no Deasil address and no marketing page, only Powered by", () => {
        const { container } = renderRoute(
            <SiteProvider site={SELF_HOSTED_SITE}>
                <ErrorPage status={404} />
            </SiteProvider>,
        );
        const hrefs = [...container.querySelectorAll("a")].map((link) => link.getAttribute("href"));
        expect(hrefs).not.toContain("https://deasil.dev");
        expect(
            hrefs.filter((href) => /\/(pricing|terms|privacy|docs\/articles)/.test(href ?? "")),
        ).toEqual([]);
        expect(container.textContent).not.toMatch(/info@analyticstrend\.com|Deasil/);
        expect(container.querySelector(".powered-by")?.textContent).toBe(
            "Powered by AnalyticsTrend",
        );
        expect(container.querySelector(".powered-by a")).toHaveAttribute(
            "href",
            "https://analyticstrend.com",
        );
        expect(screen.getByRole("link", { name: "Take me home" })).toHaveAttribute("href", "/");
    });
});

describe("ErrorPage", () => {
    it("shows a 404 as the docs do, with the way home", () => {
        renderRoute(<ErrorPage status={404} />);
        expect(screen.getByText("404")).toBeTruthy();
        expect(screen.getByRole("heading", { level: 1, name: "Page not found" })).toBeTruthy();
        expect(screen.getByText(allMessages("en").common!.notFoundLine)).toBeTruthy();
        expect(screen.getByRole("link", { name: "Take me home" })).toHaveAttribute("href", "/");
    });

    it("titles a 403 as not allowed, and anything else as something gone wrong", () => {
        const { unmount } = renderRoute(<ErrorPage status={403} />);
        expect(screen.getByRole("heading", { level: 1, name: "Not allowed" })).toBeTruthy();
        expect(screen.getByText("403")).toBeTruthy();
        unmount();
        renderRoute(<ErrorPage status={500} />);
        expect(
            screen.getByRole("heading", { level: 1, name: "Something went wrong" }),
        ).toBeTruthy();
    });

    // The demo's answer when too many screens are asked for at once.
    it("words a 503 and a 429 as busy", () => {
        const words = allMessages("en").common!;
        for (const status of [503, 429]) {
            const { unmount } = renderRoute(<ErrorPage status={status} />);
            expect(screen.getByRole("heading", { level: 1, name: words.busyTitle })).toBeTruthy();
            expect(screen.getByText(words.busyLine!)).toBeTruthy();
            unmount();
        }
    });

    it("sits in the site's own header and footer, and is never indexed", () => {
        renderRoute(<ErrorPage status={404} />);
        expect(screen.getByRole("navigation", { name: "Main" })).toBeTruthy();
        expect(document.title).toBe("Page not found — AnalyticsTrend");
        expect(document.querySelector('meta[name="robots"]')?.getAttribute("content")).toBe(
            "noindex, nofollow",
        );
    });

    it("has no accessibility violations", async () => {
        const { container } = renderRoute(<ErrorPage status={404} />);
        await expectNoAxeViolations(container);
    });
});

describe("an address no page answers", () => {
    it("answers 404, and the root boundary shows the 404 page", async () => {
        let thrown: unknown = null;
        try {
            notFound();
        } catch (response) {
            thrown = response;
        }
        expect(thrown).toBeInstanceOf(Response);
        expect((thrown as Response).status).toBe(404);
        const router = createMemoryRouter(
            [
                {
                    path: "/",
                    ErrorBoundary,
                    children: [{ path: "*", loader: notFound, Component: () => null }],
                },
            ],
            { initialEntries: ["/nowhere"] },
        );
        render(<RouterProvider router={router} />);
        expect(
            await screen.findByRole("heading", { level: 1, name: "Page not found" }),
        ).toBeTruthy();
    });

    it("shows a thrown 403 as not allowed, and a thrown error as something gone wrong", async () => {
        const forbidden = createMemoryRouter([
            {
                path: "/",
                ErrorBoundary,
                loader: () => {
                    throw new Response("No", { status: 403 });
                },
                Component: () => null,
            },
        ]);
        const { unmount } = render(<RouterProvider router={forbidden} />);
        expect(await screen.findByRole("heading", { level: 1, name: "Not allowed" })).toBeTruthy();
        unmount();
        const broken = createMemoryRouter([
            {
                path: "/",
                ErrorBoundary,
                loader: () => {
                    throw new Error("boom");
                },
                Component: () => null,
            },
        ]);
        render(<RouterProvider router={broken} />);
        expect(
            await screen.findByRole("heading", { level: 1, name: "Something went wrong" }),
        ).toBeTruthy();
    });
});

describe.each(LOCALES)("ErrorPage in %s", (locale) => {
    const t = allMessages(locale).common!;

    it("says what happened in that language, and links home in it", () => {
        renderRoute(<ErrorPage status={404} />, {
            locale,
            path: locale === "en" ? "/nope" : `/${locale}/nope`,
        });
        expect(screen.getByRole("heading", { level: 1, name: t.notFoundTitle })).toBeTruthy();
        expect(screen.getByRole("link", { name: t.takeMeHome })).toHaveAttribute(
            "href",
            locale === "en" ? "/" : `/${locale}/`,
        );
    });

    it("titles a 403 and a 500 in that language", () => {
        const { unmount } = renderRoute(<ErrorPage status={403} />, { locale });
        expect(screen.getByRole("heading", { level: 1, name: t.forbiddenTitle })).toBeTruthy();
        unmount();
        renderRoute(<ErrorPage status={500} />, { locale });
        expect(screen.getByRole("heading", { level: 1, name: t.errorTitle })).toBeTruthy();
    });
});
