import { describe, expect, it } from "vitest";
import { withNavBarClasses } from "./nav-bar-classes.ts";

const page = (titleClass: string) =>
    `<header class="VPNav"><div class="VPNavBar" data-v-1><div class="wrapper"><div class="${titleClass}" data-v-2></div></div></div></header>`;

describe("withNavBarClasses", () => {
    // The classes VitePress gives the bar once it is running, written into the
    // built page, so the bar is laid out the same before and after.
    it("marks a page with a sidebar, at the top of the page", () => {
        expect(withNavBarClasses(page("VPNavBarTitle has-sidebar"), false)).toContain(
            '<div class="VPNavBar has-sidebar top" data-v-1>',
        );
    });

    it("marks the home page, which has no sidebar", () => {
        expect(withNavBarClasses(page("VPNavBarTitle"), true)).toContain(
            '<div class="VPNavBar home top" data-v-1>',
        );
    });

    it("leaves every other element alone", () => {
        const html = withNavBarClasses(page("VPNavBarTitle has-sidebar"), false);
        expect(html).toContain('<div class="VPNavBarTitle has-sidebar" data-v-2>');
        expect(html.match(/VPNavBar has-sidebar top/g)).toHaveLength(1);
    });
});
