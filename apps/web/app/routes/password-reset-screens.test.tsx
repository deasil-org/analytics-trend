import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { expectNoAxeViolations } from "../lib/axe.ts";
import { metaMatches, renderRoute } from "../lib/render.tsx";
import { ForgotPasswordForm } from "./forgot-password.tsx";
import { LoginForm } from "./login.tsx";
import { ResetPasswordForm, meta as resetMeta } from "./reset-password.tsx";

// The field meant for bots, as on the signup form: out of sight, out of the tab
// order and out of the accessibility tree, so a person never meets it.
async function expectHiddenTrap(container: HTMLElement) {
    const trap = container.querySelector<HTMLInputElement>("input[name=leave_blank]")!;
    expect(trap.tabIndex).toBe(-1);
    expect(trap.autocomplete).toBe("off");
    expect(trap.closest("[aria-hidden='true']")).not.toBeNull();
    await expectNoAxeViolations(container);
}

describe("the field meant for bots", () => {
    it("is on the sign-in form, hidden from people", async () => {
        const { container } = renderRoute(<LoginForm error={null} />);
        await expectHiddenTrap(container);
    });

    it("is on the forgot-password form, hidden from people", async () => {
        const { container } = renderRoute(<ForgotPasswordForm sent={false} error={null} />);
        await expectHiddenTrap(container);
    });
});

describe("LoginForm", () => {
    it("offers a way back in for someone who forgot their password", () => {
        renderRoute(<LoginForm error={null} />);

        expect(
            screen.getByRole("link", { name: /forgot your password/i }).getAttribute("href"),
        ).toBe("/forgot-password");
    });

    it("confirms a completed reset, as status rather than as an error", () => {
        renderRoute(
            <LoginForm
                error={null}
                notice="Your password was changed. Sign in with the new one."
            />,
        );

        expect(screen.getByRole("status").textContent).toMatch(/password was changed/i);
        expect(screen.queryByRole("alert")).toBeNull();
    });
});

describe("ForgotPasswordForm", () => {
    it("labels its field", () => {
        renderRoute(<ForgotPasswordForm sent={false} error={null} />);

        expect(screen.getByLabelText(/email/i)).toBeTruthy();
    });

    it("confirms without saying whether the address has an account", () => {
        renderRoute(<ForgotPasswordForm sent error={null} />);

        // "We sent you a link" would be true only for real accounts, and the page
        // would then answer the question the API is careful never to answer.
        const status = screen.getByRole("status").textContent ?? "";
        expect(status).toMatch(/if an account uses that address/i);
        expect(screen.queryByLabelText(/email/i)).toBeNull();
    });

    it("has no accessibility violations, before and after sending", async () => {
        const before = renderRoute(<ForgotPasswordForm sent={false} error={null} />);
        await expectNoAxeViolations(before.container);
        before.unmount();

        const after = renderRoute(<ForgotPasswordForm sent error={null} />);
        await expectNoAxeViolations(after.container);
    });
});

describe("ResetPasswordForm", () => {
    it("carries the token with the form, not in anything visible", () => {
        const { container } = renderRoute(<ResetPasswordForm token="tok_abc" error={null} />);

        const hidden = container.querySelector<HTMLInputElement>(
            'input[type="hidden"][name="token"]',
        );
        expect(hidden?.value).toBe("tok_abc");
        expect(screen.queryByText(/tok_abc/)).toBeNull();
    });

    it("states the length rule and the sign-out consequence before submission", () => {
        renderRoute(<ResetPasswordForm token="tok_abc" error={null} />);

        const password = screen.getByLabelText(/new password/i);
        const hint = document.getElementById(password.getAttribute("aria-describedby")!);
        expect(hint?.textContent).toMatch(/at least 12 characters/i);
        expect(hint?.textContent).toMatch(/signed out/i);
    });

    it("explains an incomplete link instead of showing a form that cannot work", () => {
        renderRoute(<ResetPasswordForm token={null} error={null} />);

        expect(screen.queryByLabelText(/new password/i)).toBeNull();
        expect(screen.getByRole("alert").textContent).toMatch(/incomplete/i);
    });

    it("sends no referrer, because the token is in the page's URL", () => {
        const tags = resetMeta({ matches: metaMatches() }) as Record<string, string>[];

        expect(tags.find((tag) => tag.name === "referrer")?.content).toBe("no-referrer");
        expect(tags.find((tag) => tag.name === "robots")?.content).toMatch(/noindex/);
    });

    it("has no accessibility violations, with a token, without one, and with an error", async () => {
        for (const props of [
            { token: "tok_abc", error: null },
            { token: null, error: null },
            { token: "tok_abc", error: "This reset link has expired or has already been used." },
        ]) {
            const view = renderRoute(<ResetPasswordForm {...props} />);
            await expectNoAxeViolations(view.container);
            view.unmount();
        }
    });
});
