import { screen, within } from "@testing-library/react";
import type { UserEvent } from "@testing-library/user-event";

/**
 * Opens the menu behind the button named "Actions for {name}", as a row's
 * menu is named, and returns it with the names of its entries in order.
 */
export async function openMenu(user: UserEvent, name: string) {
    await user.click(screen.getByRole("button", { name: `Actions for ${name}` }));
    const menu = within(await screen.findByRole("menu", { name: `Actions for ${name}` }));
    return { menu, items: menu.getAllByRole("menuitem").map((item) => item.textContent) };
}
