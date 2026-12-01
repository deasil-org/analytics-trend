import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { Origins } from "../components/allowed-origins.tsx";
import { englishLeft } from "../i18n/english-left.ts";
import { allMessages } from "../i18n/messages.server.ts";
import { expectNoAxeViolations } from "../lib/axe.ts";
import { renderRoute } from "../lib/render.tsx";
import { EXTENSION, projectContext, SITE } from "../lib/test-fixtures.ts";
import { SettingsView } from "./settings.tsx";
import { SetupView } from "./setup.tsx";

// A project's own screens in every language: Settings
// with its allowed domains, and Setup with its install guide, for a website
// and an extension, as a French, Spanish, Portuguese or German login sees them.

const ORIGINS: Origins = {
    kind: "web",
    allowedOrigins: ["a.test"],
    allowAnyFirefoxSafari: false,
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
            accepted: 0,
            refused: 40,
            firstSeenAt: "2026-10-01T00:00:00.000Z",
            lastSeenAt: "2026-10-05T10:00:00.000Z",
            allowed: false,
            entry: "evil.test",
        },
    ],
    warning: { kind: "refused", origins: ["evil.test"], refused: 40 },
};

describe.each(["fr", "es", "pt", "de"] as const)("a project's screens in %s", (locale) => {
    const options = { locale, path: "/projects/p1/settings", source: "login" as const };

    it("names Settings in that language", () => {
        renderRoute(
            <SettingsView
                context={projectContext(SITE)}
                writeKey="wk_123"
                notice={null}
                origins={ORIGINS}
            />,
            options,
        );
        expect(screen.getByRole("heading", { level: 1 }).textContent).toBe(
            allMessages(locale).dashboard!.sectionSettings,
        );
    });

    it("leaves no English on Settings", () => {
        const { container } = renderRoute(
            <SettingsView
                context={projectContext(SITE)}
                writeKey="wk_123"
                notice={null}
                origins={ORIGINS}
            />,
            options,
        );
        expect(englishLeft(container, locale, ["projects", "dashboard"])).toEqual([]);
    });

    it("leaves no English on a website's or an extension's Setup", () => {
        for (const project of [
            { ...SITE, lastEventAt: null },
            { ...EXTENSION, lastEventAt: null },
        ]) {
            const { container, unmount } = renderRoute(
                <SetupView context={projectContext(project)} writeKey="wk_123" />,
                { ...options, path: "/projects/p1/setup" },
            );
            expect(englishLeft(container, locale, ["projects", "dashboard"])).toEqual([]);
            unmount();
        }
    });

    it("has no accessibility violations", async () => {
        const { container } = renderRoute(
            <SettingsView
                context={projectContext(SITE)}
                writeKey="wk_123"
                notice={null}
                origins={ORIGINS}
            />,
            options,
        );
        await expectNoAxeViolations(container);
    });
});
