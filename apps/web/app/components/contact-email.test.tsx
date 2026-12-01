import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { renderToString } from "react-dom/server";
import { createMemoryRouter, RouterProvider } from "react-router";
import { describe, expect, it, vi } from "vitest";
import { renderRoute, withMessages } from "../lib/render.tsx";
import { ContactEmail } from "./contact-email.tsx";
import { MarketingShell } from "./marketing-shell.tsx";

// The contact address: three
// images in a span, nothing a bot reading the HTML can collect, and still
// usable by keyboard and screen reader.

describe("ContactEmail", () => {
    it("puts no address in the page's HTML", () => {
        const html = renderToString(withMessages(<ContactEmail />));
        expect(html).not.toContain("mailto:");
        expect(html).not.toContain("info@");
        expect(html).not.toMatch(/info.{0,40}analyticstrend\.com/);
        expect(html).not.toContain("<a ");
        expect(html).not.toContain("<button");
    });

    it("shows three images with no alt text, in a span acting as a button", () => {
        const { container } = renderRoute(<ContactEmail />);
        const span = container.querySelector("span.contact-email")!;
        expect(span.getAttribute("role")).toBe("button");
        expect(span.getAttribute("tabindex")).toBe("0");
        expect([...span.querySelectorAll("img")].map((img) => img.getAttribute("alt"))).toEqual([
            "",
            "",
            "",
        ]);
    });

    // Each image is drawn at exactly half its pixels, so it is sharp on a 2×
    // screen and the three keep their proportions when the images are redrawn.
    it("draws each part at half the size of its image", () => {
        const { container } = renderRoute(<ContactEmail />);
        for (const img of container.querySelectorAll("span.contact-email img")) {
            const file = readFileSync(
                join(import.meta.dirname, "..", "..", "public", img.getAttribute("src")!),
            );
            const [width, height] = [file.readUInt32BE(16), file.readUInt32BE(20)];
            expect(Number(img.getAttribute("width"))).toBe(width / 2);
            expect(Number(img.getAttribute("height"))).toBe(height / 2);
        }
    });

    it("is named for screen readers once the page has loaded", async () => {
        renderRoute(<ContactEmail />);
        await waitFor(() =>
            expect(
                screen.getByRole("button", { name: "Email info at analyticstrend.com" }),
            ).toBeTruthy(),
        );
    });

    it("opens the email app on a click, Enter or Space", async () => {
        const open = vi.fn();
        renderRoute(<ContactEmail open={open} />);
        const span = await screen.findByRole("button", {
            name: "Email info at analyticstrend.com",
        });
        fireEvent.click(span);
        fireEvent.keyDown(span, { key: "Enter" });
        fireEvent.keyDown(span, { key: " " });
        expect(open.mock.calls).toEqual([
            ["mailto:info@analyticstrend.com"],
            ["mailto:info@analyticstrend.com"],
            ["mailto:info@analyticstrend.com"],
        ]);
    });
});

describe("the site footer", () => {
    // Contact on every page, not only the legal ones, shown the same way: nothing in the HTML for a bot to collect.
    it("offers the contact address, and still puts none in the HTML", async () => {
        const html = renderToString(
            <RouterProvider
                router={createMemoryRouter([
                    { path: "/", element: withMessages(<MarketingShell>x</MarketingShell>) },
                ])}
            />,
        );
        expect(html).not.toContain("mailto:");
        expect(html).not.toMatch(/info.{0,40}analyticstrend\.com/);
        renderRoute(<MarketingShell>x</MarketingShell>);
        const footer = screen.getByRole("contentinfo");
        await waitFor(() =>
            expect(
                within(footer).getByRole("button", { name: "Email info at analyticstrend.com" }),
            ).toBeTruthy(),
        );
    });

    it("links the four legal documents", () => {
        renderRoute(<MarketingShell>x</MarketingShell>);
        for (const [name, href] of [
            ["Terms", "/terms"],
            ["Privacy", "/privacy"],
            ["DPA", "/dpa"],
            ["Refunds", "/refunds"],
        ]) {
            expect(screen.getByRole("link", { name })).toHaveAttribute("href", href);
        }
    });
});
