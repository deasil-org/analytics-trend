import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { SiteTracker } from "../lib/analytics.ts";
import { expectNoAxeViolations } from "../lib/axe.ts";
import { renderRoute } from "../lib/render.tsx";
import { json, mockApi } from "../lib/test-fixtures.ts";
import { action as resendAction, ResendView } from "./confirm-email-resend.tsx";
import {
    action,
    ConfirmEmailView,
    loader,
    useConfirmedEmail,
    type ConfirmState,
} from "./confirm-email.tsx";

const TOKEN = "Zx9_abcDEFghiJKLmnoPQRstuVWXyz0123456789ab";

function request(method = "GET") {
    return new Request(`http://localhost/confirm-email/${TOKEN}`, { method });
}

describe("ConfirmEmailView", () => {
    it("shows the address and a button for a live link", async () => {
        const { container } = renderRoute(<ConfirmEmailView state={{ email: "new@acme.test" }} />);
        expect(screen.getByText("new@acme.test")).toBeTruthy();
        expect(screen.getByRole("button", { name: "Confirm" })).toBeTruthy();
        await expectNoAxeViolations(container);
    });

    it("says when it is done", () => {
        renderRoute(<ConfirmEmailView state={{ confirmed: true }} />);
        expect(screen.getByText("Your email address is confirmed.")).toBeTruthy();
        expect(screen.getByRole("link", { name: /projects/i })).toHaveAttribute(
            "href",
            "/projects",
        );
    });

    it("offers a new link to someone signed in, and sign-in otherwise, for a dead link", () => {
        const { unmount } = renderRoute(
            <ConfirmEmailView state={{ dead: true, signedIn: true }} />,
        );
        expect(screen.getByText("This link has expired or has already been used.")).toBeTruthy();
        expect(screen.getByRole("button", { name: "Send a new link" })).toBeTruthy();
        unmount();

        renderRoute(<ConfirmEmailView state={{ dead: true, signedIn: false }} />);
        expect(screen.getByRole("link", { name: "Sign in" })).toHaveAttribute("href", "/login");
    });
});

describe("the confirm route", () => {
    it("only reads the link when the page loads", async () => {
        const api = mockApi((method, path) =>
            method === "GET" && path === `/api/email-confirmation/${TOKEN}`
                ? json({ email: "new@acme.test" })
                : undefined,
        );
        const state = await loader({ request: request(), params: { token: TOKEN } });
        api.restore();

        expect(state).toEqual({ email: "new@acme.test" });
        expect(api.calls.every((call) => call.startsWith("GET "))).toBe(true);
    });

    it("knows whether someone is signed in when the link is dead", async () => {
        const api = mockApi((method, path) => {
            if (path === "/api/me") return json({ userId: "u1" });
            return undefined;
        });
        const state = await loader({ request: request(), params: { token: TOKEN } });
        api.restore();

        expect(state).toEqual({ dead: true, signedIn: true });
    });

    it("confirms with the button's POST", async () => {
        const api = mockApi((method, path) =>
            method === "POST" && path === `/api/email-confirmation/${TOKEN}`
                ? new Response(null, { status: 204 })
                : undefined,
        );
        const result = await action({ request: request("POST"), params: { token: TOKEN } });
        api.restore();

        expect(result).toEqual({ confirmed: true });
    });
});

describe("ResendView", () => {
    it("words each outcome as it happened", () => {
        const { unmount } = renderRoute(
            <ResendView email="new@acme.test" result={{ confirmed: true }} />,
        );
        expect(screen.getByText("Your email address is already confirmed.")).toBeTruthy();
        expect(screen.queryByText(/We sent/)).toBeNull();
        unmount();

        renderRoute(<ResendView email="new@acme.test" result={{ sent: "new@acme.test" }} />);
        expect(screen.getByText(/We sent a new link to/)).toBeTruthy();
    });
});

describe("sending a new link", () => {
    const post = () => new Request("http://localhost/confirm-email", { method: "POST" });

    it("says where it went", async () => {
        const api = mockApi((method, path) => {
            if (path === "/api/me") return json({ email: "new@acme.test" });
            if (method === "POST" && path === "/api/email-confirmation")
                return json({ sent: true });
            return undefined;
        });
        const result = await resendAction({ request: post() });
        api.restore();

        expect(result).toEqual({ sent: "new@acme.test" });
    });

    it("says the address is already confirmed rather than claiming a send", async () => {
        const api = mockApi((method, path) => {
            if (path === "/api/me") return json({ email: "new@acme.test" });
            if (method === "POST" && path === "/api/email-confirmation")
                return json({ confirmed: true });
            return undefined;
        });
        const result = await resendAction({ request: post() });
        api.restore();

        expect(result).toEqual({ confirmed: true });
    });

    it("passes on the API's reason when three went out today", async () => {
        const reason =
            "Three links have been sent today. Check your spam folder, or try again tomorrow.";
        const api = mockApi((method, path) => {
            if (path === "/api/me") return json({ email: "new@acme.test" });
            if (method === "POST" && path === "/api/email-confirmation")
                return json({ error: reason }, 429);
            return undefined;
        });
        const result = await resendAction({ request: post() });
        api.restore();

        expect(result).toEqual({ error: reason });
    });

    it("sends someone signed out to sign in first", async () => {
        const api = mockApi(() => new Response("{}", { status: 401 }));
        const thrown = await resendAction({ request: post() }).catch((error: unknown) => error);
        api.restore();

        expect((thrown as Response).headers.get("location")).toBe("/login?next=/confirm-email");
    });
});

describe("useConfirmedEmail", () => {
    function Probe({ state, track }: { state: ConfirmState; track: SiteTracker }) {
        useConfirmedEmail(state, track);
        return null;
    }

    it("sends email_confirmed once the link has worked, and only once", () => {
        const track = vi.fn();
        const { rerender } = render(<Probe state={{ email: "a@acme.test" }} track={track} />);
        expect(track).not.toHaveBeenCalled();
        rerender(<Probe state={{ confirmed: true }} track={track} />);
        rerender(<Probe state={{ confirmed: true }} track={track} />);
        expect(track).toHaveBeenCalledTimes(1);
        expect(track).toHaveBeenCalledWith("email_confirmed");
    });

    it("sends nothing for a dead link", () => {
        const track = vi.fn();
        render(<Probe state={{ dead: true, signedIn: false }} track={track} />);
        expect(track).not.toHaveBeenCalled();
    });
});
