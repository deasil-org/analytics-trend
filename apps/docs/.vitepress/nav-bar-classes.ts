// VitePress's header bar gets its classes (has-sidebar, home, top) only once
// it is running in the browser: VPNavBar.vue fills them in after mounting. So
// every built page arrives with a bare "VPNavBar", laid out as if there were
// no sidebar, and the whole bar, its divider with it, jumps sideways as the
// page starts. Writing the same classes into the built page keeps the bar
// where it ends up; the browser then sets what is already there.
//
// Whether the page has a sidebar is read from the bar's own title, which
// VitePress renders with that class on the server too. "top" because a page
// loads at the top; scrolled, the class only changes the bar's background.
export function withNavBarClasses(html: string, isHome: boolean): string {
    const classes = [
        html.includes('class="VPNavBarTitle has-sidebar"') && "has-sidebar",
        isHome && "home",
        "top",
    ].filter(Boolean);
    return html.replace('<div class="VPNavBar"', `<div class="VPNavBar ${classes.join(" ")}"`);
}
