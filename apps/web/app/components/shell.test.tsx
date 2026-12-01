import { screen, waitFor, within } from "@testing-library/react";
import { userEvent } from "@testing-library/user-event";
import { beforeEach, describe, expect, it } from "vitest";
import { expectNoAxeViolations } from "../lib/axe.ts";
import { renderRoute } from "../lib/render.tsx";
import { SiteProvider } from "../lib/site.tsx";
import { ACCOUNT, APP, asRole, EXTENSION, SELF_HOSTED_SITE, SITE } from "../lib/test-fixtures.ts";
import { DownloadCsv } from "./download-csv.tsx";
import { Shell, type AccountPage, type Current } from "./shell.tsx";

beforeEach(() => {
    localStorage.clear();
    document.documentElement.removeAttribute("data-theme");
});

function renderShell({
    current,
    page,
    isOperator = false,
}: { current?: Current; page?: AccountPage; isOperator?: boolean } = {}) {
    return renderRoute(
        <Shell
            context={{ ...ACCOUNT, me: { ...ACCOUNT.me, isOperator } }}
            current={current}
            page={page}
        >
            <h1>Page</h1>
        </Shell>,
    );
}

function projectsNav() {
    return within(screen.getByRole("navigation", { name: "Projects" }));
}

// The open project's reports, the first of its two groups.
function reports() {
    return within(screen.getByRole("list", { name: "Reports" }));
}

// Theme and Sign out sit behind the signed-in email at the foot.
async function openYouMenu() {
    await userEvent.click(screen.getByText("founder@acme.test", { selector: "summary *" }));
}

describe("the confirmation banner", () => {
    it("asks an unconfirmed login to confirm, and offers a new link", async () => {
        const { container } = renderRoute(
            <Shell context={{ ...ACCOUNT, me: { ...ACCOUNT.me, emailConfirmed: false } }}>
                <h1>Page</h1>
            </Shell>,
        );

        const banner = screen.getByRole("status");
        expect(banner.textContent).toContain(
            "Confirm your email address to invite people. We sent a link to founder@acme.test.",
        );
        expect(
            within(banner).getByRole("button", { name: "Send a new link" }).closest("form"),
        ).toHaveAttribute("action", "/confirm-email");
        await expectNoAxeViolations(container);
    });

    it("is absent once the address is confirmed", () => {
        renderShell();
        expect(screen.queryByText(/Confirm your email address/)).toBeNull();
    });
});

describe("Shell", () => {
    it("offers a skip link as the first focusable element", async () => {
        renderShell();
        await userEvent.tab();

        // Without this, a keyboard user tabs through the whole navigation on every
        // single page before reaching the content they came for.
        expect(screen.getByRole("link", { name: /skip to content/i })).toHaveFocus();
    });

    it("points the skip link at the main landmark", () => {
        renderShell();

        const target = screen
            .getByRole("link", { name: /skip to content/i })
            .getAttribute("href")
            ?.slice(1);
        expect(screen.getByRole("main").id).toBe(target);
    });

    it("puts the logo first, linking to the projects list", () => {
        renderShell();
        const brands = screen.getAllByRole("link", { name: "AnalyticsTrend" });
        expect(brands.length).toBeGreaterThan(0);
        for (const brand of brands) expect(brand).toHaveAttribute("href", "/projects");
    });

    it("reaches every project from the project switcher, whatever page is open", async () => {
        // The complaint this layout answers: nothing should be reachable only by
        // knowing its URL.
        renderShell({ page: "projects" });

        await userEvent.click(projectsNav().getByRole("button", { name: /project/i }));
        expect(screen.getByRole("menuitem", { name: /my site/i })).toHaveAttribute(
            "href",
            "/projects/p-site",
        );
        expect(screen.getByRole("menuitem", { name: /my extension/i })).toHaveAttribute(
            "href",
            "/projects/p-ext",
        );
    });

    it("says each project's health in words in the switcher", async () => {
        renderShell();

        // Colour is never the only signal: the health is written beside the name.
        await userEvent.click(projectsNav().getByRole("button", { name: /project/i }));
        expect(screen.getByRole("menuitem", { name: /my site/i }).textContent).toMatch(
            /receiving events/i,
        );
        expect(screen.getByRole("menuitem", { name: /my extension/i }).textContent).toMatch(
            /waiting for first event/i,
        );
    });

    it("names the open project on the switcher", () => {
        renderShell({ current: { project: SITE, section: "overview" } });
        expect(projectsNav().getByRole("button", { name: /project/i }).textContent).toContain(
            "My Site",
        );
    });

    it("offers every project, all projects and a new one in the project switcher's menu", async () => {
        renderShell({ page: "projects" });
        expect(projectsNav().queryByRole("link", { name: /new project/i })).toBeNull();
        await userEvent.click(projectsNav().getByRole("button", { name: /project/i }));
        const menu = screen;
        expect(menu.getByRole("menuitem", { name: "All projects" })).toHaveAttribute(
            "href",
            "/projects",
        );
        expect(menu.getByRole("menuitem", { name: "New project" })).toHaveAttribute(
            "href",
            "/projects/new",
        );
    });

    it("shows only the open project's sections inside a project, in Reports and Project groups", () => {
        renderShell({ current: { project: SITE, section: "overview" } });
        expect(screen.queryByRole("navigation", { name: "Account" })).toBeNull();
        const nav = within(screen.getByRole("navigation", { name: "Project" }));
        const group = within(nav.getByRole("list", { name: "Reports" }));
        expect(group.getByRole("link", { name: "Overview" })).toBeTruthy();
        expect(group.queryByRole("link", { name: "Settings" })).toBeNull();
        const project = within(nav.getByRole("list", { name: "Project" }));
        expect(project.getAllByRole("link").map((link) => link.textContent)).toEqual([
            "Setup",
            "Settings",
        ]);
    });

    it("shows the account's pages outside a project, and no project sections", () => {
        renderShell({ page: "account-members" });
        expect(screen.queryByRole("navigation", { name: "Project" })).toBeNull();
        const nav = within(screen.getByRole("navigation", { name: "Account" }));
        expect(nav.getByRole("link", { name: "Members" })).toHaveAttribute("aria-current", "page");
    });

    it("keeps theme and sign out in the you menu, which starts closed", () => {
        renderShell({ current: { project: SITE, section: "overview" } });
        const menu = screen
            .getByText("founder@acme.test", { selector: "summary *" })
            .closest("details")!;
        expect(menu).not.toHaveAttribute("open");
        expect(within(menu).getByRole("button", { name: /sign out/i })).toBeTruthy();
        expect(within(menu).getByRole("button", { name: /theme/i })).toBeTruthy();
    });

    it("lists the open project's pages under Project, with the current one marked", () => {
        renderShell({ current: { project: SITE, section: "events" } });
        const nav = within(screen.getByRole("navigation", { name: "Project" }));
        expect(nav.getByRole("link", { name: "Overview" })).toHaveAttribute(
            "href",
            "/projects/p-site",
        );
        expect(nav.getByRole("link", { name: "Events" })).toHaveAttribute("aria-current", "page");
    });

    it("opens the menu as a drawer on a phone, and closes it by keyboard", async () => {
        renderShell();
        const button = screen.getByRole("button", { name: "Menu" });
        await userEvent.click(button);
        expect(screen.getByRole("dialog", { name: "Menu" })).toBeTruthy();
        await userEvent.keyboard("{Escape}");
        await waitFor(() => expect(document.activeElement).toBe(button));
    });

    // A press beside the drawer closes it too, but a touch user is shown a
    // button for it (mobile design, app-07).
    it("closes the drawer from its own Close button", async () => {
        renderShell();
        await userEvent.click(screen.getByRole("button", { name: "Menu" }));
        const drawer = within(screen.getByRole("dialog", { name: "Menu" }));
        // The library's drawer draws its own, named in the active language.
        await userEvent.click(drawer.getByRole("button", { name: "Close" }));
        await waitFor(() => expect(screen.queryByRole("dialog", { name: "Menu" })).toBeNull());
    });

    it("shows the open project's sections under it, and marks where you are", () => {
        renderShell({ current: { project: SITE, section: "events" } });

        const sections = within(screen.getByRole("navigation", { name: "Project" }));
        for (const label of ["Events", "Retention", "Setup", "Settings"]) {
            expect(sections.getByRole("link", { name: label })).toBeTruthy();
        }
        expect(sections.getByRole("link", { name: "Events" })).toHaveAttribute(
            "aria-current",
            "page",
        );
        expect(sections.getByRole("link", { name: "Events" })).toHaveAttribute(
            "href",
            "/projects/p-site/events",
        );
    });

    it("offers Sources for a website, between Pages and Referrals", () => {
        renderShell({ current: { project: SITE, section: "sources" } });

        const sections = reports();
        const labels = sections.getAllByRole("link").map((link) => link.textContent);
        expect(labels.indexOf("Sources")).toBe(labels.indexOf("Pages") + 1);
        expect(labels.indexOf("Sources")).toBe(labels.indexOf("Referrals") - 1);
        expect(sections.getByRole("link", { name: "Sources" })).toHaveAttribute(
            "href",
            "/projects/p-site/sources",
        );
        expect(sections.getByRole("link", { name: "Sources" })).toHaveAttribute(
            "aria-current",
            "page",
        );
    });

    it("does not offer Sources for an extension, which has no referrers", () => {
        renderShell({ current: { project: EXTENSION, section: "overview" } });

        const sections = reports();
        expect(sections.queryByRole("link", { name: "Sources" })).toBeNull();
        expect(sections.queryByRole("link", { name: "Pages" })).toBeNull();
        expect(sections.queryByRole("link", { name: "Referrals" })).toBeNull();
        expect(sections.getByRole("link", { name: "Events" })).toBeTruthy();
    });

    // An app or an extension always; a website once it has
    // sent a version.
    it("offers Versions after Devices where the project has versions, and only there", () => {
        renderShell({ current: { project: EXTENSION, section: "overview" } });
        const labels = reports()
            .getAllByRole("link")
            .map((link) => link.textContent);
        expect(labels.indexOf("Versions")).toBe(labels.indexOf("Devices") + 1);
        expect(reports().getByRole("link", { name: "Versions" })).toHaveAttribute(
            "href",
            "/projects/p-ext/versions",
        );
    });

    // An app has Screens where a website has Pages.
    it("offers an app Screens after Overview, and never Pages", () => {
        renderShell({ current: { project: APP, section: "overview" } });
        const labels = reports()
            .getAllByRole("link")
            .map((link) => link.textContent);
        expect(labels.indexOf("Screens")).toBe(labels.indexOf("Overview") + 1);
        expect(labels).not.toContain("Pages");
        expect(reports().getByRole("link", { name: "Screens" })).toHaveAttribute(
            "href",
            "/projects/p-app/screens",
        );
    });

    it("offers a website Pages, and never Screens", () => {
        renderShell({ current: { project: SITE, section: "overview" } });
        const labels = reports()
            .getAllByRole("link")
            .map((link) => link.textContent);
        expect(labels).toContain("Pages");
        expect(labels).not.toContain("Screens");
    });

    it("does not offer Versions to a website that has sent none", () => {
        renderShell({ current: { project: { ...SITE, hasVersions: false }, section: "overview" } });
        expect(reports().queryByRole("link", { name: "Versions" })).toBeNull();
    });

    it("offers Versions to a website once it has sent one", () => {
        renderShell({ current: { project: { ...SITE, hasVersions: true }, section: "overview" } });
        expect(reports().getByRole("link", { name: "Versions" })).toBeTruthy();
    });

    it("does not show another project's sections", () => {
        renderShell({ current: { project: SITE, section: "overview" } });

        expect(
            within(screen.getByRole("navigation", { name: "Project" })).queryByText(EXTENSION.name),
        ).toBeNull();
    });

    it("offers the operator screen only to operators", () => {
        renderShell();
        expect(screen.queryByRole("link", { name: /operator admin/i })).toBeNull();

        renderShell({ isOperator: true });
        expect(screen.getByRole("link", { name: /operator admin/i })).toHaveAttribute(
            "href",
            "/admin",
        );
    });

    it("sends an operator to the domain requests when some are waiting", () => {
        renderRoute(
            <Shell
                context={{ ...ACCOUNT, me: { ...ACCOUNT.me, isOperator: true, pendingDomains: 2 } }}
            >
                <h1>Page</h1>
            </Shell>,
        );
        expect(screen.getByRole("link", { name: "Operator admin · 2 waiting" })).toHaveAttribute(
            "href",
            "/admin/domains",
        );
    });

    it("lists every operator page on an operator page, marking the open one", () => {
        renderRoute(
            <Shell
                context={{ ...ACCOUNT, me: { ...ACCOUNT.me, isOperator: true, pendingDomains: 2 } }}
                page="admin"
                operatorPage="protected-domains"
            >
                <h1>Page</h1>
            </Shell>,
        );
        const nav = screen.getByRole("navigation", { name: "Operator" });
        expect(
            within(nav)
                .getAllByRole("link")
                .map((link) => [link.textContent, link.getAttribute("href")]),
        ).toEqual([
            ["Logins", "/admin"],
            ["Accounts", "/admin/accounts"],
            ["Invitations", "/admin/invitations"],
            ["Domain requests · 2 waiting", "/admin/domains"],
            ["Protected domains", "/admin/protected-domains"],
            ["Invite codes", "/admin/invite-codes"],
        ]);
        expect(within(nav).getByRole("link", { name: "Protected domains" })).toHaveAttribute(
            "aria-current",
            "page",
        );
        expect(screen.queryByRole("link", { name: /operator admin/i })).toBeNull();
    });

    it("shows who is signed in and lets them sign out", async () => {
        renderShell();

        // The switcher names the account; the foot names the person.
        expect(screen.getByText("Acme", { selector: "summary *" })).toBeTruthy();
        await openYouMenu();
        // A POST form, not a link: signing out changes state.
        const signOut = screen.getByRole("button", { name: /sign out/i });
        expect(signOut.closest("form")).toHaveAttribute("method", "post");
        expect(signOut.closest("form")?.getAttribute("action")).toMatch(/\/logout$/);
    });

    it("collapses behind a Menu button that reports its state", async () => {
        renderShell();
        const menu = screen.getByRole("button", { name: "Menu" });

        expect(menu).toHaveAttribute("aria-expanded", "false");
        await userEvent.click(menu);
        expect(menu).toHaveAttribute("aria-expanded", "true");
    });

    it("lets someone switch theme and remembers it", async () => {
        renderShell();
        await openYouMenu();

        await userEvent.click(screen.getByRole("button", { name: /theme/i }));
        await userEvent.click(await screen.findByRole("menuitemradio", { name: /dark/i }));

        expect(document.documentElement.getAttribute("data-theme")).toBe("dark");
        expect(localStorage.getItem("analyticstrend.theme")).toBe("dark");
    });

    it("hides New project from a reader", async () => {
        renderRoute(
            <Shell context={asRole(ACCOUNT, "read")}>
                <h1>Page</h1>
            </Shell>,
        );
        expect(screen.queryByRole("link", { name: /new project/i })).toBeNull();
        await userEvent.click(projectsNav().getByRole("button", { name: /project/i }));
        expect(screen.getByRole("menuitem", { name: "All projects" })).toBeTruthy();
        expect(screen.queryByRole("menuitem", { name: "New project" })).toBeNull();
    });

    it("shows an operator how many domain requests are waiting", () => {
        renderRoute(
            <Shell
                context={{ ...ACCOUNT, me: { ...ACCOUNT.me, isOperator: true, pendingDomains: 2 } }}
            >
                <h1>Page</h1>
            </Shell>,
        );
        expect(screen.getByRole("link", { name: "Operator admin · 2 waiting" })).toBeTruthy();
    });

    it("shows Domains to an admin only", () => {
        renderShell();
        const nav = within(screen.getByRole("navigation", { name: "Account" }));
        expect(nav.getByRole("link", { name: "Domains" })).toHaveAttribute(
            "href",
            "/account/domains",
        );
    });

    it("hides Domains from a writer", () => {
        renderRoute(
            <Shell context={asRole(ACCOUNT, "write")}>
                <h1>Page</h1>
            </Shell>,
        );
        const nav = within(screen.getByRole("navigation", { name: "Account" }));
        expect(nav.queryByRole("link", { name: "Domains" })).toBeNull();
    });

    it("shows Access tokens to an Admin and to a member allowed them, and hides it otherwise", () => {
        const { unmount } = renderShell();
        expect(
            within(screen.getByRole("navigation", { name: "Account" })).getByRole("link", {
                name: "Access tokens",
            }),
        ).toHaveAttribute("href", "/account/tokens");
        unmount();

        const writer = asRole(ACCOUNT, "write");
        const { unmount: gone } = renderRoute(
            <Shell context={writer}>
                <h1>Page</h1>
            </Shell>,
        );
        expect(
            within(screen.getByRole("navigation", { name: "Account" })).queryByRole("link", {
                name: "Access tokens",
            }),
        ).toBeNull();
        gone();

        const allowed = {
            ...writer,
            me: { ...writer.me, account: { ...writer.me.account, tokensAllowed: true } },
        };
        renderRoute(
            <Shell context={allowed}>
                <h1>Page</h1>
            </Shell>,
        );
        expect(
            within(screen.getByRole("navigation", { name: "Account" })).getByRole("link", {
                name: "Access tokens",
            }),
        ).toBeTruthy();
    });

    it("links to the account's members and settings", () => {
        renderShell();
        const nav = within(screen.getByRole("navigation", { name: "Account" }));
        expect(nav.getByRole("link", { name: "Members" })).toHaveAttribute(
            "href",
            "/account/members",
        );
        expect(nav.getByRole("link", { name: "General" })).toHaveAttribute("href", "/account");
    });

    it("has no accessibility violations", async () => {
        const { container } = renderShell({
            current: { project: SITE, section: "overview" },
            isOperator: true,
        });

        await expectNoAxeViolations(container);
    });

    it("offers Locations and Devices after Events, for a website and an extension alike", () => {
        const { unmount } = renderShell({ current: { project: SITE, section: "locations" } });
        const site = reports();
        expect(site.getAllByRole("link").map((link) => link.textContent)).toEqual([
            "Overview",
            "Pages",
            "Sources",
            "Referrals",
            "Events",
            "Goals",
            "Funnels",
            "Journeys",
            "Locations",
            "Devices",
            "Retention",
        ]);
        expect(site.getByRole("link", { name: "Locations" })).toHaveAttribute(
            "aria-current",
            "page",
        );
        unmount();

        renderShell({ current: { project: EXTENSION, section: "devices" } });
        const extension = reports();
        expect(extension.getByRole("link", { name: "Devices" })).toHaveAttribute(
            "href",
            "/projects/p-ext/devices",
        );
    });

    it("carries the range and filters into every section link", () => {
        renderShell({
            current: {
                project: SITE,
                section: "overview",
                scope: {
                    range: { kind: "preset", days: 7 },
                    filters: [{ dimension: "country", value: "CA" }],
                },
            },
        });
        const sections = reports();
        expect(sections.getByRole("link", { name: "Overview" })).toHaveAttribute(
            "href",
            "/projects/p-site?range=7&filter=country%3ACA",
        );
        expect(sections.getByRole("link", { name: "Locations" })).toHaveAttribute(
            "href",
            "/projects/p-site/locations?range=7&filter=country%3ACA",
        );
    });
});

describe("the shell in the demo", () => {
    const demo = { ...ACCOUNT, demo: true as const, me: { ...ACCOUNT.me, email: "" } };

    function renderDemo() {
        return renderRoute(
            <Shell context={demo} current={{ project: SITE, section: "overview" }}>
                <h1>Overview</h1>
            </Shell>,
        );
    }

    // The demo offers no downloads (demo-door.server.ts): every screen inside
    // the shell draws its Download CSV switched off, with no address in it.
    it("switches off the downloads of the screens inside it", () => {
        const { container } = renderRoute(
            <Shell context={demo} current={{ project: SITE, section: "overview" }}>
                <DownloadCsv href="/projects/p-site/pages.csv?range=7" />
            </Shell>,
        );
        expect(screen.getByRole("button", { name: /Download CSV/ })).toBeDisabled();
        expect(container.innerHTML).not.toContain("pages.csv");
    });

    // The demo's pass (lib/demo-pass.ts) is given to a followed link only while
    // a demo screen is on the page, and the shell is what says one is. In a
    // member's shell the same address is their own project.
    it("has the demo's pass given to the links followed inside it, and a member's shell does not", async () => {
        const { cleanup } = await import("@testing-library/react");
        const { DEMO_PASS_STORAGE_KEY, installDemoPass } = await import("../lib/demo-pass.ts");
        const uninstall = installDemoPass({ go: () => {} });
        const kept = `${Math.floor(Date.now() / 1000) + 3_600}.${"a".repeat(43)}`;
        localStorage.setItem(DEMO_PASS_STORAGE_KEY, kept);
        // Where the browser was about to go when the click got past every listener.
        const follow = (anchor: HTMLElement) => {
            let href: string | null = null;
            const last = (event: Event) => {
                href = anchor.getAttribute("href");
                event.preventDefault();
            };
            window.addEventListener("click", last);
            anchor.click();
            window.removeEventListener("click", last);
            return href;
        };
        const inside = <a href="/projects/p-site/journeys?range=7">A screen</a>;

        try {
            renderRoute(
                <Shell context={demo} current={{ project: SITE, section: "overview" }}>
                    {inside}
                </Shell>,
            );
            expect(follow(screen.getByText("A screen"))).toBe(
                `/projects/p-site/journeys?range=7&pass=${kept}`,
            );
            cleanup();

            renderRoute(
                <Shell context={ACCOUNT} current={{ project: SITE, section: "overview" }}>
                    {inside}
                </Shell>,
            );
            expect(follow(screen.getByText("A screen"))).toBe("/projects/p-site/journeys?range=7");
        } finally {
            uninstall();
        }
    });

    it("says the data is made up, and offers to sign up", () => {
        renderDemo();
        const banner = screen.getByRole("region", { name: "Demo" });
        expect(banner.textContent).toContain(
            "Demo with made-up data. Nothing here is a real project.",
        );
        expect(within(banner).getByRole("link", { name: "Sign up free" })).toHaveAttribute(
            "href",
            "/signup",
        );
    });

    it("keeps the reports and drops everything that belongs to an account", () => {
        renderDemo();
        expect(reports().getByRole("link", { name: "Overview" })).toBeTruthy();
        expect(screen.queryByRole("link", { name: "Setup" })).toBeNull();
        expect(screen.queryByRole("link", { name: "Settings" })).toBeNull();
        expect(screen.queryByRole("list", { name: "Project" })).toBeNull();
        expect(screen.queryByRole("navigation", { name: "Account" })).toBeNull();
        expect(screen.queryByRole("link", { name: "All projects" })).toBeNull();
        expect(screen.queryByRole("button", { name: /sign out/i })).toBeNull();
    });

    it("has no accessibility violations", async () => {
        const { container } = renderDemo();
        await expectNoAxeViolations(container);
    });
});

// Over the plan's events, or paused, told to the
// people who can act on it.
describe("the usage banner", () => {
    const over = {
        ...ACCOUNT,
        me: { ...ACCOUNT.me, usage: { plan: "starter" as const, state: "over" as const } },
    };
    const paused = {
        ...ACCOUNT,
        me: { ...ACCOUNT.me, usage: { plan: "starter" as const, state: "paused" as const } },
    };

    it("tells an admin the account is over its plan, and where collection pauses", () => {
        renderRoute(<Shell context={over}>x</Shell>);
        const banner = screen.getByRole("status", { name: "Usage" });
        expect(banner.textContent).toContain(
            "Acme is over the 100,000 events its Starter plan includes this month.",
        );
        expect(banner.textContent).toContain("collection pauses at 120,000");
    });

    it("tells a Write member that collection has paused", () => {
        renderRoute(<Shell context={asRole(paused, "write")}>x</Shell>);
        expect(screen.getByRole("status", { name: "Usage" }).textContent).toContain(
            "Acme has paused collecting events",
        );
    });

    it("shows nothing to a Read member, or when usage is fine", () => {
        const { unmount } = renderRoute(<Shell context={asRole(paused, "read")}>x</Shell>);
        expect(screen.queryByRole("status", { name: "Usage" })).toBeNull();
        unmount();
        renderRoute(<Shell context={ACCOUNT}>x</Shell>);
        expect(screen.queryByRole("status", { name: "Usage" })).toBeNull();
    });

    it("links Plan and usage from the account's pages", () => {
        renderRoute(
            <Shell context={ACCOUNT} page="account-usage">
                x
            </Shell>,
        );
        expect(screen.getByRole("link", { name: "Plan and usage" })).toHaveAttribute(
            "aria-current",
            "page",
        );
    });
});

// An account with no plan, or a failed payment, told to
// admins and Write members; Billing itself is for admins.
describe("billing in the shell", () => {
    const withBilling = (billing: {
        stage: "off" | "trial" | "paid" | "comped" | "grace" | "stopped" | "removed";
        until: string | null;
        pastDue: boolean;
    }) => ({
        ...ACCOUNT,
        me: { ...ACCOUNT.me, billing },
    });

    it("links Billing for an admin only", () => {
        const { unmount } = renderRoute(
            <Shell context={ACCOUNT} page="account-billing">
                x
            </Shell>,
        );
        expect(screen.getByRole("link", { name: "Billing" })).toHaveAttribute(
            "aria-current",
            "page",
        );
        unmount();
        renderRoute(<Shell context={asRole(ACCOUNT, "write")}>x</Shell>);
        expect(screen.queryByRole("link", { name: "Billing" })).toBeNull();
    });

    it("tells admins and Write members where an account with no plan stands", () => {
        const grace = renderRoute(
            <Shell
                context={withBilling({
                    stage: "grace",
                    until: "2027-03-03T00:00:00.000Z",
                    pastDue: false,
                })}
            >
                x
            </Shell>,
        );
        expect(screen.getByRole("status", { name: "Billing" }).textContent).toContain(
            "Acme has no plan. Choose one by March 3, 2027 to keep collecting events.",
        );
        grace.unmount();
        const stopped = renderRoute(
            <Shell
                context={asRole(
                    withBilling({
                        stage: "stopped",
                        until: "2027-04-02T00:00:00.000Z",
                        pastDue: false,
                    }),
                    "write",
                )}
            >
                x
            </Shell>,
        );
        expect(screen.getByRole("status", { name: "Billing" }).textContent).toContain(
            "Acme has stopped collecting events. Choose a plan to start again; the data is removed on April 2, 2027.",
        );
        stopped.unmount();
        const removed = renderRoute(
            <Shell context={withBilling({ stage: "removed", until: null, pastDue: false })}>
                x
            </Shell>,
        );
        expect(screen.getByRole("status", { name: "Billing" }).textContent).toContain(
            "Acme's data was removed. Choose a plan to start collecting again.",
        );
        removed.unmount();
        renderRoute(
            <Shell context={withBilling({ stage: "paid", until: null, pastDue: true })}>x</Shell>,
        );
        expect(screen.getByRole("status", { name: "Billing" }).textContent).toContain(
            "A payment did not go through. Update your card in Billing.",
        );
    });

    it("shows nothing to a Read member, or while all is well", () => {
        const { unmount } = renderRoute(
            <Shell
                context={asRole(
                    withBilling({ stage: "stopped", until: null, pastDue: false }),
                    "read",
                )}
            >
                x
            </Shell>,
        );
        expect(screen.queryByRole("status", { name: "Billing" })).toBeNull();
        unmount();
        for (const stage of ["off", "trial", "paid", "comped"] as const) {
            const each = renderRoute(
                <Shell context={withBilling({ stage, until: null, pastDue: false })}>x</Shell>,
            );
            expect(screen.queryByRole("status", { name: "Billing" })).toBeNull();
            each.unmount();
        }
    });
});

describe("the login's language", () => {
    // Copied into the browser's stored choice, so the site's landing script
    // and the docs follow the login on every device it signs in on.
    it("is remembered in the browser on every dashboard page", async () => {
        localStorage.clear();
        renderRoute(
            <Shell context={{ ...ACCOUNT, me: { ...ACCOUNT.me, locale: "pt" } }}>
                <h1>Page</h1>
            </Shell>,
            { locale: "pt", source: "login" },
        );
        await waitFor(() => expect(localStorage.getItem("analyticstrend.language")).toBe("pt"));
    });
});

describe("the shell of a self-hosted copy", () => {
    function renderSelfHosted(site = SELF_HOSTED_SITE) {
        return renderRoute(
            <SiteProvider site={site}>
                <Shell context={ACCOUNT} page="account-general">
                    <h1>Page</h1>
                </Shell>
            </SiteProvider>,
        );
    }

    it("links back to analyticstrend.com from its foot", () => {
        const { container } = renderSelfHosted();
        const foot = container.querySelector(".sidebar-foot") as HTMLElement;
        expect(
            within(foot).getByRole("link", { name: "AnalyticsTrend" }).getAttribute("href"),
        ).toBe("https://analyticstrend.com");
    });

    it("links the host's terms, never ours", () => {
        const { container } = renderSelfHosted({
            ...SELF_HOSTED_SITE,
            terms: { terms: "https://example.org/terms", privacy: "https://example.org/privacy" },
        });
        const foot = container.querySelector(".sidebar-foot")!;
        expect(foot.querySelector('a[href="https://example.org/terms"]')).not.toBeNull();
        expect(foot.querySelector('a[href="/terms"]')).toBeNull();
    });

    it("shows no terms when the host set none", () => {
        const { container } = renderSelfHosted();
        expect(container.querySelector('.sidebar-foot a[href="/terms"]')).toBeNull();
        expect(container.querySelector('.sidebar-foot a[href="/privacy"]')).toBeNull();
    });

    it("shows the host's logo in place of ours", () => {
        renderSelfHosted({
            ...SELF_HOSTED_SITE,
            brand: { logo: "/api/brand/logo", logoDark: null, light: null, dark: null },
        });
        const logos = screen.getAllByRole("img", { name: "Example Org" });
        expect(logos.length).toBeGreaterThan(0);
        for (const logo of logos) expect(logo.getAttribute("src")).toBe("/api/brand/logo");
    });
});

describe("the shell of analyticstrend.com", () => {
    it("has no Powered by line", () => {
        const { container } = renderShell();
        expect(container.querySelector(".sidebar-foot")!.textContent).not.toContain("Powered by");
    });
});
