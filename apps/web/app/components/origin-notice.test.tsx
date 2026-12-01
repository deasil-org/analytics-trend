import { screen } from "@testing-library/react";
import { userEvent } from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { renderRoute } from "../lib/render.tsx";
import { allMessages } from "../i18n/messages.server.ts";
import { createTranslator } from "../i18n/react.tsx";
import { warningText } from "./allowed-origins.tsx";

const EN = createTranslator("en", allMessages("en"), "projects");
import { OriginNotice } from "./origin-notice.tsx";

afterEach(() => {
    localStorage.clear();
    vi.restoreAllMocks();
});

describe("warningText", () => {
    it("words each warning", () => {
        expect(warningText({ kind: "unlisted", origins: ["a.test", "b.test"] }, EN)).toBe(
            "Events arrived from 2 domains: a.test, b.test. If some of these are not yours, list the ones that are.",
        );
        expect(warningText({ kind: "refused", origins: ["evil.test"], refused: 40 }, EN)).toBe(
            "40 events from evil.test were turned away. If one of these is yours, allow it.",
        );
    });
});

describe("OriginNotice", () => {
    const warning = { kind: "unlisted" as const, origins: ["a.test", "b.test"] };

    it("says what was seen and links to the setting", async () => {
        renderRoute(<OriginNotice warning={warning} projectId="p1" />);
        expect(await screen.findByText(/Events arrived from 2 domains/)).toBeTruthy();
        expect(screen.getByRole("link", { name: "Allowed domains" })).toHaveAttribute(
            "href",
            "/projects/p1/settings#allowed-origins",
        );
    });

    it("can be dismissed for a week, remembered in this browser", async () => {
        renderRoute(<OriginNotice warning={warning} projectId="p1" />);
        await userEvent.click(await screen.findByRole("button", { name: "Dismiss for 7 days" }));
        expect(screen.queryByText(/Events arrived/)).toBeNull();
        expect(Number(localStorage.getItem("origin-notice:p1"))).toBeGreaterThan(Date.now() - 5000);
    });

    it("stays hidden while dismissed, and shows again after a week", async () => {
        localStorage.setItem("origin-notice:p1", String(Date.now() - 86_400_000));
        const { unmount } = renderRoute(<OriginNotice warning={warning} projectId="p1" />);
        expect(screen.queryByText(/Events arrived/)).toBeNull();
        unmount();
        localStorage.setItem("origin-notice:p1", String(Date.now() - 8 * 86_400_000));
        renderRoute(<OriginNotice warning={warning} projectId="p1" />);
        expect(await screen.findByText(/Events arrived/)).toBeTruthy();
    });

    it("still shows when storage cannot be read", async () => {
        vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
            throw new Error("blocked");
        });
        renderRoute(<OriginNotice warning={warning} projectId="p1" />);
        expect(await screen.findByText(/Events arrived/)).toBeTruthy();
    });

    it("renders nothing without a warning", () => {
        const { container } = renderRoute(<OriginNotice warning={null} projectId="p1" />);
        expect(container.textContent).toBe("");
    });
});
