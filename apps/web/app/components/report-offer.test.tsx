import { screen, within } from "@testing-library/react";
import { userEvent } from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { renderRoute } from "../lib/render.tsx";
import { ReportOffer } from "./report-offer.tsx";

// The offer of the weekly report on the projects page.

afterEach(() => {
    localStorage.clear();
    vi.restoreAllMocks();
});

describe("ReportOffer", () => {
    it("offers the report, turning it on in one press", async () => {
        renderRoute(<ReportOffer accountId="a1" />);
        const offer = await screen.findByRole("region", { name: "Weekly report" });
        expect(offer.textContent).toContain("Get a weekly summary by email.");
        const form = within(offer).getByRole("button", { name: "Turn on" }).closest("form")!;
        expect(form).toHaveAttribute("action", "/account/notifications");
        expect(within(form).getByDisplayValue("weeklyReport")).toHaveAttribute("name", "intent");
        expect(within(form).getByDisplayValue("true")).toHaveAttribute("name", "value");
    });

    it("can be dismissed, and stays dismissed in this browser", async () => {
        const { unmount } = renderRoute(<ReportOffer accountId="a1" />);
        await userEvent.click(await screen.findByRole("button", { name: "Not now" }));
        expect(screen.queryByRole("region", { name: "Weekly report" })).toBeNull();
        unmount();
        renderRoute(<ReportOffer accountId="a1" />);
        expect(screen.queryByRole("region", { name: "Weekly report" })).toBeNull();
    });

    it("still offers when storage cannot be read", async () => {
        vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
            throw new Error("blocked");
        });
        renderRoute(<ReportOffer accountId="a1" />);
        expect(await screen.findByRole("region", { name: "Weekly report" })).toBeTruthy();
    });
});
