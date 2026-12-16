import { screen, waitFor, within } from "@testing-library/react";
import { userEvent } from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { TwoFactorPanel } from "../components/two-factor-panel.tsx";
import { expectNoAxeViolations } from "../lib/axe.ts";
import { maskPath } from "../lib/analytics.ts";
import { renderRoute, renderSending } from "../lib/render.tsx";
import { ACCOUNT, asRole } from "../lib/test-fixtures.ts";
import { MembersView, type MembersData } from "./account-members.tsx";
import { LostView } from "./login-lost.tsx";
import { ResetLinkView } from "./two-factor-reset.tsx";

// Two-factor sign-in outside the sign-in itself:
// your own panel, an Admin's column on Members, and the reset by email.

const STATUS = { enabledAt: "2026-10-03T10:00:00.000Z", recoveryCodesLeft: 8, waitingReset: null };

describe("the Two-factor sign-in panel", () => {
    it("shows recovery codes left and the three actions, and no Turn off", () => {
        renderRoute(<TwoFactorPanel status={STATUS} result={null} timeZone="UTC" />);
        expect(screen.getByText(/8 of 10 left/)).toBeTruthy();
        for (const name of [
            "New recovery codes",
            "Move to a new authenticator",
            "Forget trusted browsers",
        ]) {
            expect(screen.getByRole("button", { name })).toBeTruthy();
        }
        expect(screen.queryByRole("button", { name: /turn off/i })).toBeNull();
    });

    it("shows new codes once, and the new key while moving", () => {
        const { unmount } = renderRoute(
            <TwoFactorPanel
                status={STATUS}
                result={{ recoveryCodes: ["7k2m-9qpd", "x4hn-2wte"] }}
                timeZone="UTC"
            />,
        );
        expect(
            within(screen.getByRole("list", { name: "Recovery codes" })).getAllByRole("listitem"),
        ).toHaveLength(2);
        unmount();
        renderRoute(
            <TwoFactorPanel
                status={STATUS}
                result={{ move: { key: "JBSW Y3DP", uri: "otpauth://x", qrSvg: "<svg></svg>" } }}
                timeZone="UTC"
            />,
        );
        expect(screen.getByText("JBSW Y3DP")).toBeTruthy();
        expect(screen.getByRole("button", { name: "Confirm the new authenticator" })).toBeTruthy();
        // An <img>, which password managers can read, as on the setup screen.
        const qr = screen.getByRole("img", { name: "QR code for your new authenticator app" });
        expect(qr.tagName).toBe("IMG");
        expect(qr.getAttribute("src")).toBe(
            `data:image/svg+xml;charset=utf-8,${encodeURIComponent("<svg></svg>")}`,
        );
    });

    // Each code is good once: a second send would be refused as reused.
    it("sends a current code once, however it is submitted", async () => {
        const { sends } = renderSending(
            <TwoFactorPanel status={STATUS} result={null} timeZone="UTC" />,
        );
        const user = userEvent.setup();
        await user.type(screen.getByLabelText("Current code"), "123456");
        await user.keyboard("{Enter}");
        await user.click(screen.getByRole("button", { name: "New recovery codes" }));
        expect(sends()).toBe(1);
    });

    it("confirms a new authenticator once, however it is submitted", async () => {
        const { sends } = renderSending(
            <TwoFactorPanel
                status={STATUS}
                result={{ move: { key: "JBSW Y3DP", uri: "otpauth://x", qrSvg: "<svg></svg>" } }}
                timeZone="UTC"
            />,
        );
        const user = userEvent.setup();
        await user.type(screen.getByLabelText("Code from the new app"), "123456");
        await user.keyboard("{Enter}");
        await user.click(screen.getByRole("button", { name: "Confirm the new authenticator" }));
        expect(sends()).toBe(1);
    });

    it("has no accessibility violations", async () => {
        const { container } = renderRoute(
            <TwoFactorPanel status={STATUS} result={null} timeZone="UTC" />,
        );
        await expectNoAxeViolations(container);
    });
});

const DATA: MembersData = {
    domains: [],
    members: [
        {
            userId: "u1",
            email: "founder@acme.test",
            role: "admin",
            joinedAt: "2026-09-01T00:00:00.000Z",
            external: null,
            tokensAllowed: true,
            twoFactor: "on",
            projects: "all",
        },
        {
            userId: "u2",
            email: "sam@acme.test",
            role: "write",
            joinedAt: "2026-09-10T00:00:00.000Z",
            external: null,
            tokensAllowed: false,
            twoFactor: "on",
            projects: [{ id: "p-site", name: "My Site" }],
        },
        {
            userId: "u3",
            email: "ana@acme.test",
            role: "read",
            joinedAt: "2026-09-12T00:00:00.000Z",
            external: null,
            tokensAllowed: false,
            twoFactor: "none",
            projects: [{ id: "p-site", name: "My Site" }],
        },
        {
            userId: "u4",
            email: "kim@acme.test",
            role: "read",
            joinedAt: "2026-09-12T00:00:00.000Z",
            external: null,
            tokensAllowed: false,
            twoFactor: { resetDue: "2026-11-08T12:00:00.000Z" },
            projects: [{ id: "p-site", name: "My Site" }],
        },
    ],
    invitations: [],
};

describe("the Two-factor column on Members", () => {
    const row = (email: string) =>
        screen.getByRole("rowheader", { name: new RegExp(email) }).closest("tr")!;

    // What a member's menu offers, by name. Each test opens one menu only.
    async function menuOf(email: string) {
        await userEvent.click(
            within(row(email)).getByRole("button", { name: `Actions for ${email}` }),
        );
        const menu = await screen.findByRole("menu", { name: `Actions for ${email}` });
        return {
            menu: within(menu),
            items: within(menu)
                .getAllByRole("menuitem")
                .map((item) => item.textContent),
        };
    }

    it("shows On, Not set up yet and Reset on <date>, in words", () => {
        renderRoute(<MembersView context={ACCOUNT} data={DATA} result={null} />);
        expect(screen.getByRole("columnheader", { name: "Two-factor" })).toBeTruthy();
        expect(within(row("sam@acme.test")).getByText("On")).toBeTruthy();
        expect(within(row("ana@acme.test")).getByText("Not set up yet")).toBeTruthy();
        expect(within(row("kim@acme.test")).getByText(/Reset on November 8/)).toBeTruthy();
    });

    it("offers Reset in the menu of a member whose two-factor sign-in is on", async () => {
        renderRoute(<MembersView context={ACCOUNT} data={DATA} result={null} />);
        expect((await menuOf("sam@acme.test")).items).toEqual([
            "Edit",
            "Reset two-factor sign-in",
            "Remove",
        ]);
    });

    it("offers no reset to a member who has not set it up, or to the Admin for their own", async () => {
        const page = renderRoute(<MembersView context={ACCOUNT} data={DATA} result={null} />);
        expect((await menuOf("ana@acme.test")).items).toEqual(["Edit", "Remove"]);
        page.unmount();
        // An Admin's own is on General.
        renderRoute(<MembersView context={ACCOUNT} data={DATA} result={null} />);
        expect((await menuOf("founder@acme.test")).items).toEqual(["Leave this account"]);
    });

    it("offers to cancel a reset that waits, and sends it without asking", async () => {
        const { sends } = renderSending(
            <MembersView context={ACCOUNT} data={DATA} result={null} />,
        );
        const { menu, items } = await menuOf("kim@acme.test");
        expect(items).toEqual(["Edit", "Cancel the reset", "Remove"]);
        await userEvent.click(menu.getByRole("menuitem", { name: "Cancel the reset" }));
        await waitFor(() => expect(sends()).toBe(1));
        expect(screen.queryByRole("alertdialog")).toBeNull();
    });

    it("Reset asks first, with the agreed words", async () => {
        const { sends } = renderSending(
            <MembersView context={ACCOUNT} data={DATA} result={null} />,
        );
        const { menu } = await menuOf("sam@acme.test");
        await userEvent.click(menu.getByRole("menuitem", { name: "Reset two-factor sign-in" }));
        const dialog = await screen.findByRole("alertdialog");
        expect(within(dialog).getByRole("heading").textContent).toBe(
            "Reset sam@acme.test's two-factor sign-in?",
        );
        expect(dialog.textContent).toContain(
            "sam@acme.test is signed out everywhere and sets up a new authenticator at their next sign-in. Their password is still needed, so this never lets anyone else in.",
        );
        expect(sends()).toBe(0);
        await userEvent.click(
            within(dialog).getByRole("button", { name: "Reset two-factor sign-in" }),
        );
        await waitFor(() => expect(sends()).toBe(1));
    });

    it("only Admins see the column", () => {
        renderRoute(<MembersView context={asRole(ACCOUNT, "write")} data={DATA} result={null} />);
        expect(screen.queryByRole("columnheader", { name: "Two-factor" })).toBeNull();
    });
});

describe("a lost authenticator", () => {
    it("offers the recovery code, an Admin, then the reset by email", () => {
        renderRoute(<LostView result={null} />);
        expect(
            screen.getByRole("link", { name: /use a recovery code/i }).getAttribute("href"),
        ).toBe("/login/code?recovery=1");
        expect(screen.getByRole("button", { name: "Email me a reset link" })).toBeTruthy();
        expect(document.body.textContent).toMatch(/recover your email address first/i);
    });

    it("says when the reset falls due, and that Admins can cancel it", () => {
        renderRoute(<LostView result={{ dueAt: "2026-11-08T12:00:00.000Z", confirmed: true }} />);
        expect(document.body.textContent).toContain("November 8");
        expect(document.body.textContent).toMatch(/Admin.*can cancel it/);
    });

    it("no public screen mentions the operator, or any option beyond recovering the email address", () => {
        for (const view of [
            <LostView result={null} />,
            <LostView result={{ emailed: true }} />,
            <ResetLinkView state={{ email: "pat@acme.test" }} />,
            <ResetLinkView state={{ dueAt: "2026-11-08T12:00:00.000Z" }} />,
            <ResetLinkView state={{ expired: true }} />,
        ]) {
            const { unmount } = renderRoute(view);
            const text = (document.querySelector("main")?.textContent ?? "").toLowerCase();
            expect(text).not.toContain("operator");
            expect(text).not.toContain("contact");
            expect(text).not.toMatch(/no other way|cannot be recovered|locked out for good/);
            unmount();
        }
    });

    it("has no accessibility violations", async () => {
        const { container } = renderRoute(<LostView result={null} />);
        await expectNoAxeViolations(container);
    });
});

describe("the reset link", () => {
    it("asks to confirm, naming the login", () => {
        renderRoute(<ResetLinkView state={{ email: "pat@acme.test" }} />);
        expect(document.body.textContent).toContain("pat@acme.test");
        expect(screen.getByRole("button", { name: "Reset two-factor sign-in" })).toBeTruthy();
    });

    it("is masked in analytics paths", () => {
        expect(maskPath("/two-factor-reset/Zx9_abc-DEF", { token: "Zx9_abc-DEF" })).toBe(
            "/two-factor-reset/:token",
        );
    });
});
