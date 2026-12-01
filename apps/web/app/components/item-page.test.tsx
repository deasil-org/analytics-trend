import { readFileSync } from "node:fs";
import { join } from "node:path";
import { screen, waitFor, within } from "@testing-library/react";
import { userEvent } from "@testing-library/user-event";
import { Button, MenuItem, TextField } from "deasil-components";
import { describe, expect, it } from "vitest";
import { expectNoAxeViolations } from "../lib/axe.ts";
import { renderRoute, renderSending } from "../lib/render.tsx";
import { ItemHeader, ItemPage, RouteForm, RowMenu } from "./item-page.tsx";

// The pieces every item page shares: the way back
// to the list, the form that is sent the way the app's other forms are, and
// the menu of what can be done to one item.
const CSS = readFileSync(join(import.meta.dirname, "item-page.css"), "utf8");

describe("ItemHeader", () => {
    it("links back to the list, above the page's one heading", () => {
        renderRoute(
            <ItemHeader
                back={{ href: "/projects/p1/goals?range=7d", label: "Back to goals" }}
                title="New goal"
                description="Counted from now on."
            />,
        );
        const back = screen.getByRole("link", { name: "Back to goals" });
        expect(back).toHaveAttribute("href", "/projects/p1/goals?range=7d");
        const heading = screen.getByRole("heading", { level: 1, name: "New goal" });
        expect(
            back.compareDocumentPosition(heading) & Node.DOCUMENT_POSITION_FOLLOWING,
        ).toBeTruthy();
        expect(screen.getByText("Counted from now on.")).toBeInTheDocument();
        // The arrow is decoration: the link's words say where it goes.
        expect(back.querySelector("svg")).toHaveAttribute("aria-hidden", "true");
    });

    it("makes the way back a full touch target under a coarse pointer", () => {
        const coarse = CSS.slice(CSS.indexOf("@media (pointer: coarse)"));
        expect(coarse).toMatch(/\.item-back\s*\{[^}]*min-block-size:\s*var\(--dc-touch-target\)/);
    });

    it("keeps the form to a readable width", () => {
        expect(CSS).toMatch(/\.item-page\s*\{[^}]*max-inline-size:\s*40rem/);
    });

    it("has no accessibility violations", async () => {
        const { container } = renderRoute(
            <ItemPage>
                <ItemHeader back={{ href: "/x", label: "Back to goals" }} title="New goal" />
            </ItemPage>,
        );
        await expectNoAxeViolations(container);
    });
});

describe("RouteForm", () => {
    const form = (
        <RouteForm aria-label="New goal">
            <input type="hidden" name="intent" value="create" />
            <TextField label="Name" name="name" isRequired />
            <Button type="submit">Add goal</Button>
        </RouteForm>
    );

    it("is a form that posts, so it still sends without script", () => {
        renderRoute(form);
        expect(screen.getByRole("form", { name: "New goal" })).toHaveAttribute("method", "post");
    });

    it("sends once, however many times the button is pressed while the first is on its way", async () => {
        const user = userEvent.setup();
        const { sends } = renderSending(form);
        await user.type(screen.getByLabelText(/Name/), "Signed up");
        await user.click(screen.getByRole("button", { name: /Add goal/ }));
        await waitFor(() => expect(sends()).toBe(1));
        await user.click(screen.getByRole("button", { name: /Add goal/ }));
        await user.keyboard("{Enter}");
        expect(sends()).toBe(1);
        expect(screen.getByRole("form", { name: "New goal" })).toHaveAttribute("aria-busy", "true");
    });

    it("does not send a form the browser finds incomplete", async () => {
        const user = userEvent.setup();
        const { sends } = renderSending(form);
        await user.click(screen.getByRole("button", { name: /Add goal/ }));
        expect(sends()).toBe(0);
    });
});

describe("RowMenu", () => {
    const menu = (
        <RowMenu name="Signed up">
            <MenuItem id="edit" label="Edit" href="/projects/p1/goals/g1/edit" />
            <MenuItem id="delete" label="Delete" tone="danger" />
        </RowMenu>
    );

    it("is a button named for its item, which opens what can be done to it", async () => {
        const user = userEvent.setup();
        renderRoute(menu);
        await user.click(screen.getByRole("button", { name: "Actions for Signed up" }));
        const list = within(await screen.findByRole("menu", { name: "Actions for Signed up" }));
        expect(list.getByRole("menuitem", { name: "Edit" })).toHaveAttribute(
            "href",
            "/projects/p1/goals/g1/edit",
        );
        expect(list.getByRole("menuitem", { name: "Delete" })).toHaveAttribute(
            "data-tone",
            "danger",
        );
    });

    it("is named in the page's language", () => {
        renderRoute(menu, { locale: "de", source: "login" });
        expect(screen.getByRole("button", { name: "Aktionen für Signed up" })).toBeInTheDocument();
    });

    it("has no accessibility violations, closed or open", async () => {
        const user = userEvent.setup();
        const { container } = renderRoute(menu);
        await expectNoAxeViolations(container);
        await user.click(screen.getByRole("button", { name: "Actions for Signed up" }));
        // The open menu alone, not the whole document: React Aria keeps its last
        // announcement in a live region there, and an earlier test's pending
        // button leaves one that names an element that test has removed.
        const open = await screen.findByRole("menu");
        await expectNoAxeViolations(open.closest<HTMLElement>(".dc-popover") ?? open);
    });
});
