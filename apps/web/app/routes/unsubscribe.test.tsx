import { screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { expectNoAxeViolations } from "../lib/axe.ts";
import { metaMatches, renderRoute } from "../lib/render.tsx";
import { json, mockApi } from "../lib/test-fixtures.ts";
import { action, loader, meta, UnsubscribeView } from "./unsubscribe.tsx";

// Turning one email off from the link in it, without signing in. Opening the
// link changes nothing; the button, or a mail app's one-click POST, does.

describe("UnsubscribeView", () => {
    it("names the email and the account, and asks before changing anything", () => {
        renderRoute(
            <UnsubscribeView state={{ kind: "weekly-report", accountName: "Acme", on: true }} />,
        );
        expect(screen.getByText("Stop the weekly report for Acme?")).toBeTruthy();
        expect(screen.getByRole("button", { name: "Unsubscribe" }).closest("form")).toHaveAttribute(
            "method",
            "post",
        );
    });

    it("says when the email is already off, and after unsubscribing", () => {
        const { unmount } = renderRoute(
            <UnsubscribeView state={{ kind: "no-events", accountName: "Acme", on: false }} />,
        );
        expect(screen.getByRole("status").textContent).toBe(
            "You will not get the no-events alert for Acme.",
        );
        // The shell's header has its own buttons (theme, language); the page's are in main.
        expect(within(screen.getByRole("main")).queryByRole("button")).toBeNull();
        unmount();
        renderRoute(<UnsubscribeView state={{ invalid: true }} />);
        expect(screen.getByRole("alert").textContent).toBe("This unsubscribe link is not valid.");
    });

    it("names the traffic-spike alert", () => {
        renderRoute(<UnsubscribeView state={{ kind: "spike", accountName: "Acme", on: true }} />);
        expect(screen.getByText("Stop the traffic-spike alert for Acme?")).toBeTruthy();
    });

    it("keeps the token out of the referrer", () => {
        expect(meta({ matches: metaMatches("en") })).toContainEqual({
            name: "referrer",
            content: "no-referrer",
        });
    });

    it("has no accessibility violations", async () => {
        const { container } = renderRoute(
            <UnsubscribeView state={{ kind: "weekly-report", accountName: "Acme", on: true }} />,
        );
        await expectNoAxeViolations(container);
    });
});

describe("the unsubscribe loader and action", () => {
    it("only reads on GET", async () => {
        const api = mockApi((method, path) =>
            method === "GET" && path === "/api/unsubscribe?token=tok"
                ? json({ kind: "weekly-report", accountName: "Acme", on: true })
                : undefined,
        );
        const state = await loader({ params: { token: "tok" } });
        api.restore();
        expect(state).toEqual({ kind: "weekly-report", accountName: "Acme", on: true });
        expect(api.calls).toEqual(["GET /api/unsubscribe?token=tok"]);
    });

    it("calls a link that does not verify invalid", async () => {
        const api = mockApi(() => json({ error: "This unsubscribe link is not valid" }, 404));
        expect(await loader({ params: { token: "bad" } })).toEqual({ invalid: true });
        api.restore();
    });

    it("unsubscribes on the page's button and on a mail app's one-click POST alike", async () => {
        for (const body of [
            new URLSearchParams({ intent: "unsubscribe" }),
            new URLSearchParams({ "List-Unsubscribe": "One-Click" }),
        ]) {
            let sent: unknown = null;
            const api = mockApi((method, path, init) => {
                if (method === "POST" && path === "/api/unsubscribe") {
                    sent = JSON.parse(String(init?.body));
                    return json({ kind: "weekly-report", accountName: "Acme", on: false });
                }
                return undefined;
            });
            const state = await action({
                request: new Request("http://localhost/unsubscribe/tok", { method: "POST", body }),
                params: { token: "tok" },
            });
            api.restore();
            expect(sent).toEqual({ token: "tok" });
            expect(state).toEqual({ kind: "weekly-report", accountName: "Acme", on: false });
        }
    });
});
