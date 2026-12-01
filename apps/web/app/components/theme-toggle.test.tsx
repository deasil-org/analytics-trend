import { screen, waitFor, within } from "@testing-library/react";
import { userEvent } from "@testing-library/user-event";
import { afterEach, describe, expect, it } from "vitest";
import { expectNoAxeViolations } from "../lib/axe.ts";
import { renderRoute } from "../lib/render.tsx";
import { THEME_STORAGE_KEY } from "../lib/theme.ts";
import { ThemeToggle } from "./theme-toggle.tsx";

// The colour theme control. In a header it is a moon or a
// sun, as the screens draw it; in the dashboard's own menu it is the word
// "Theme". Either way it opens the same three choices, as the component
// library's menu with one chosen.

afterEach(() => {
    localStorage.clear();
    delete document.documentElement.dataset.theme;
});

async function openChoices(user: ReturnType<typeof userEvent.setup>) {
    await user.click(screen.getByRole("button", { name: "Colour theme" }));
    return within(await screen.findByRole("menu", { name: "Colour theme" }));
}

describe("the icon theme control", () => {
    it("is a button named for what it does, with its pictures hidden from screen readers", () => {
        const { container } = renderRoute(<ThemeToggle variant="icon" />);
        const button = screen.getByRole("button", { name: "Colour theme" });
        expect(button.getAttribute("aria-expanded")).not.toBe("true");
        expect(button.textContent).toBe("");
        const pictures = [...container.querySelectorAll("svg")];
        expect(
            pictures.map(
                (svg) => /theme-icon-(moon|sun)/.exec(svg.getAttribute("class") ?? "")?.[1],
            ),
        ).toEqual(["moon", "sun"]);
        for (const svg of pictures) expect(svg.getAttribute("aria-hidden")).toBe("true");
    });

    it("opens the three choices, with the stored one checked", async () => {
        const user = userEvent.setup();
        localStorage.setItem(THEME_STORAGE_KEY, "dark");
        renderRoute(<ThemeToggle variant="icon" />);
        const menu = await openChoices(user);
        const choices = menu.getAllByRole("menuitemradio");
        expect(choices.map((choice) => choice.textContent)).toEqual(["Light", "Dark", "System"]);
        expect(menu.getByRole("menuitemradio", { name: "Dark" })).toHaveAttribute(
            "aria-checked",
            "true",
        );
    });

    it("closes with Escape and puts the focus back on the button", async () => {
        const user = userEvent.setup();
        renderRoute(<ThemeToggle variant="icon" />);
        await openChoices(user);
        await user.keyboard("{Escape}");
        await waitFor(() => expect(screen.queryByRole("menu")).toBeNull());
        await waitFor(() =>
            expect(document.activeElement).toBe(
                screen.getByRole("button", { name: "Colour theme" }),
            ),
        );
    });

    it("moves between the choices with the arrow keys", async () => {
        const user = userEvent.setup();
        renderRoute(<ThemeToggle variant="icon" />);
        await user.click(screen.getByRole("button", { name: "Colour theme" }));
        await screen.findByRole("menu");
        const before = document.activeElement;
        await user.keyboard("{ArrowDown}");
        expect(document.activeElement).not.toBe(before);
        expect(document.activeElement?.getAttribute("role")).toBe("menuitemradio");
    });

    it("stores the choice made with the keyboard, closes, and returns the focus", async () => {
        const user = userEvent.setup();
        renderRoute(<ThemeToggle variant="icon" />);
        const menu = await openChoices(user);
        menu.getByRole("menuitemradio", { name: "Dark" }).focus();
        await user.keyboard("{Enter}");
        expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe("dark");
        await waitFor(() => expect(screen.queryByRole("menu")).toBeNull());
        await waitFor(() =>
            expect(document.activeElement).toBe(
                screen.getByRole("button", { name: "Colour theme" }),
            ),
        );
    });

    it("has no accessibility violations, closed or open", async () => {
        const user = userEvent.setup();
        const { container } = renderRoute(<ThemeToggle variant="icon" />);
        await expectNoAxeViolations(container);
        await openChoices(user);
        await expectNoAxeViolations(container);
    });
});

describe("the text theme control", () => {
    it("is still the word Theme, for the dashboard's menu", () => {
        renderRoute(<ThemeToggle />);
        expect(screen.getByRole("button", { name: "Theme" }).textContent).toBe("Theme");
    });
});
