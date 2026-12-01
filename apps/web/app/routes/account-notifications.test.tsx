import { screen, waitFor, within } from "@testing-library/react";
import { userEvent } from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { expectNoAxeViolations } from "../lib/axe.ts";
import { renderRecording, renderRoute } from "../lib/render.tsx";
import { ACCOUNT, accountRoutes, json, mockApi } from "../lib/test-fixtures.ts";
import { action, loader, NotificationsView } from "./account-notifications.tsx";

// Each member's own email choices for the current account.

function post(fields: Record<string, string>) {
    const form = new FormData();
    for (const [key, value] of Object.entries(fields)) form.set(key, value);
    return new Request("http://localhost/account/notifications", { method: "POST", body: form });
}

describe("NotificationsView", () => {
    it("shows each email as one switch that says its state and what a press does", () => {
        renderRoute(
            <NotificationsView
                context={ACCOUNT}
                choices={{ weeklyReport: false, noEventsAlert: true, spikeAlert: true }}
                error={null}
            />,
        );
        const weekly = screen.getByRole("switch", { name: "Weekly report" });
        expect(weekly).not.toBeChecked();
        expect(weekly).toHaveAccessibleDescription("Turn on the weekly report");
        const button = screen.getByRole("switch", { name: "No-events alert" });
        expect(button).toBeChecked();
        expect(button).toHaveAccessibleDescription("Turn off the no-events alert");
        const spike = screen.getByRole("switch", { name: "Traffic-spike alert" });
        expect(spike).toBeChecked();
        expect(spike).toHaveAccessibleDescription("Turn off the traffic-spike alert");
    });

    it("saves a switch as soon as it is flipped, sending which setting and its new state", async () => {
        const user = userEvent.setup();
        const sent = renderRecording(
            <NotificationsView
                context={ACCOUNT}
                choices={{ weeklyReport: false, noEventsAlert: true, spikeAlert: true }}
                error={null}
            />,
        );
        await user.click(screen.getByRole("switch", { name: "No-events alert" }));
        await waitFor(() => expect(sent).toEqual([{ intent: "noEventsAlert", value: "false" }]));
    });

    it("is marked in the account menu", () => {
        renderRoute(
            <NotificationsView
                context={ACCOUNT}
                choices={{ weeklyReport: false, noEventsAlert: true, spikeAlert: true }}
                error={null}
            />,
        );
        expect(screen.getByRole("link", { name: "Notifications" })).toHaveAttribute(
            "aria-current",
            "page",
        );
    });

    it("has no accessibility violations", async () => {
        const { container } = renderRoute(
            <NotificationsView
                context={ACCOUNT}
                choices={{ weeklyReport: true, noEventsAlert: false, spikeAlert: false }}
                error={null}
            />,
        );
        await expectNoAxeViolations(container);
    });
});

describe("the notifications loader and action", () => {
    it("reads the member's choices for the current account", async () => {
        const api = mockApi((method, path) =>
            path === "/api/accounts/a1/notifications"
                ? json({ weeklyReport: true, noEventsAlert: false, spikeAlert: false })
                : accountRoutes(method, path),
        );
        const data = await loader({
            request: new Request("http://localhost/account/notifications"),
        });
        api.restore();
        expect(data.choices).toEqual({
            weeklyReport: true,
            noEventsAlert: false,
            spikeAlert: false,
        });
    });

    it("saves one choice and comes back to the page", async () => {
        let body: unknown = null;
        const api = mockApi((method, path, init) => {
            if (method === "PUT" && path === "/api/accounts/a1/notifications") {
                body = JSON.parse(String(init?.body));
                return json({ weeklyReport: true, noEventsAlert: true });
            }
            return accountRoutes(method, path);
        });
        const result = (await action({
            request: post({ intent: "weeklyReport", value: "true" }),
        })) as Response;
        api.restore();
        expect(body).toEqual({ weeklyReport: true });
        expect(result.status).toBe(302);
        expect(result.headers.get("location")).toBe("/account/notifications");
    });
});

// Product news, for the login in every account.
describe("product news in Notifications", () => {
    it("shows the login's choice as a switch", () => {
        renderRoute(
            <NotificationsView
                context={{ ...ACCOUNT, me: { ...ACCOUNT.me, productNews: true } }}
                choices={{ weeklyReport: false, noEventsAlert: false, spikeAlert: false }}
                error={null}
            />,
        );
        const panel = screen.getByRole("region", { name: "Product news" });
        expect(panel.textContent).toContain("For your login, in every account.");
        expect(within(panel).getByRole("switch", { name: "Product news" })).toBeChecked();
    });

    it("saves the change for the login", async () => {
        let body: unknown = null;
        const api = mockApi((method, path, init) => {
            if (method === "PUT" && path === "/api/me/product-news") {
                body = JSON.parse(String(init?.body));
                return json({ productNews: false });
            }
            return accountRoutes(method, path);
        });
        const result = (await action({
            request: post({ intent: "productNews", value: "false" }),
        })) as Response;
        api.restore();
        expect(body).toEqual({ on: false });
        expect(result.headers.get("location")).toBe("/account/notifications");
    });
});
