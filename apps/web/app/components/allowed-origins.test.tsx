import { screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { expectNoAxeViolations } from "../lib/axe.ts";
import { renderRoute } from "../lib/render.tsx";
import projects from "../i18n/messages/en/projects.ts";
import { AllowedOrigins, type Origins } from "./allowed-origins.tsx";

const LIMIT_TEXT = projects.limitText;

const ID = "abcdefghijklmnopabcdefghijklmnop";

const WEB: Origins = {
    kind: "web",
    allowedOrigins: [],
    allowAnyFirefoxSafari: true,
    seen: [
        {
            origin: "a.test",
            accepted: 120,
            refused: 0,
            firstSeenAt: "2026-09-20T00:00:00.000Z",
            lastSeenAt: "2026-10-06T10:00:00.000Z",
            allowed: true,
            entry: "a.test",
        },
        {
            origin: "evil.test",
            accepted: 40,
            refused: 0,
            firstSeenAt: "2026-10-01T00:00:00.000Z",
            lastSeenAt: "2026-10-05T10:00:00.000Z",
            allowed: true,
            entry: "evil.test",
        },
        {
            origin: "(none)",
            accepted: 2,
            refused: 0,
            firstSeenAt: "2026-10-01T00:00:00.000Z",
            lastSeenAt: "2026-10-05T10:00:00.000Z",
            allowed: true,
            entry: null,
        },
    ],
    warning: { kind: "unlisted", origins: ["a.test", "evil.test"] },
};

function renderPanel(origins: Origins = WEB, canWrite = true) {
    return renderRoute(<AllowedOrigins origins={origins} canWrite={canWrite} timeZone="UTC" />);
}

describe("AllowedOrigins", () => {
    it("says an empty list lets anyone send, and what a list cannot stop", () => {
        renderPanel();
        const panel = screen.getByRole("region", { name: "Allowed domains" });
        expect(panel.textContent).toContain("Any site can send events to this project.");
        expect(panel.textContent).toContain(LIMIT_TEXT);
        expect(LIMIT_TEXT).toBe(
            "This stops your snippet being reused on someone else's site, and stray traffic from copies of your extension. It cannot stop someone who sends events from a script, because a script can claim to come from any domain.",
        );
        expect(screen.getByRole("textbox", { name: "Allowed domains, one per line" })).toBeTruthy();
    });

    it("shows the warning inside the panel", () => {
        renderPanel();
        expect(
            within(screen.getByRole("region", { name: "Allowed domains" })).getByRole("status")
                .textContent,
        ).toBe(
            "Events arrived from 2 domains: a.test, evil.test. If some of these are not yours, list the ones that are.",
        );
    });

    it("lists where events came from, as text, with each row labelled", () => {
        renderPanel();
        const row = screen.getByRole("row", { name: /evil\.test/ });
        expect(within(row).getByText("40")).toBeTruthy();
        expect(screen.queryByRole("link", { name: "evil.test" })).toBeNull();
        expect(screen.getByText("No origin (not a browser)")).toBeTruthy();
    });

    it("offers Allow for an origin a list would refuse, and marks the allowed", () => {
        renderPanel({
            ...WEB,
            allowedOrigins: ["a.test"],
            seen: WEB.seen.map((row) => ({
                ...row,
                allowed: row.origin === "a.test",
                refused: row.origin === "evil.test" ? 40 : 0,
            })),
            warning: { kind: "refused", origins: ["evil.test"], refused: 40 },
        });
        expect(
            within(screen.getByRole("row", { name: /a\.test/ })).getByText("Allowed"),
        ).toBeTruthy();
        const allow = screen.getByRole("button", { name: "Allow evil.test" });
        const form = allow.closest("form")!;
        expect(within(form).getByDisplayValue("allow-origin")).toHaveAttribute("name", "intent");
        expect(within(form).getByDisplayValue("evil.test")).toHaveAttribute("name", "origin");
        expect(screen.queryByRole("button", { name: /Allow \(none\)/ })).toBeNull();
        expect(screen.getByRole("region", { name: "Allowed domains" }).textContent).toContain(
            "Only these can send events to this project:",
        );
    });

    it("asks an extension for IDs, with the Firefox and Safari setting explained", () => {
        renderPanel({ ...WEB, kind: "extension", allowedOrigins: [ID], seen: [], warning: null });
        expect(screen.getByRole("region", { name: "Allowed extensions" })).toBeTruthy();
        expect(
            (
                screen.getByRole("textbox", {
                    name: "Allowed extension IDs, one per line",
                }) as HTMLTextAreaElement
            ).value,
        ).toBe(ID);
        expect(
            screen.getByRole("checkbox", { name: "Accept events from Firefox and Safari" }),
        ).toBeChecked();
        expect(
            screen.getByText(
                "This lets in any Firefox or Safari extension, not only yours, because their addresses change on every install.",
            ),
        ).toBeTruthy();
    });

    it("shows a reader the list without anything to change", () => {
        renderPanel({ ...WEB, allowedOrigins: ["a.test"] }, false);
        expect(screen.queryByRole("textbox")).toBeNull();
        expect(screen.queryByRole("button")).toBeNull();
        expect(screen.getByText("a.test", { selector: "li" })).toBeTruthy();
    });

    it("has no accessibility violations", async () => {
        const { container } = renderPanel();
        await expectNoAxeViolations(container);
    });
});
