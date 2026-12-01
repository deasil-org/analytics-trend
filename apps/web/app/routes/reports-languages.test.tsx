import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { englishLeft } from "../i18n/english-left.ts";
import { allMessages } from "../i18n/messages.server.ts";
import { createTranslator } from "../i18n/react.tsx";
import { expectNoAxeViolations } from "../lib/axe.ts";
import { mockOverview } from "../lib/mocks/overview.ts";
import { renderRoute } from "../lib/render.tsx";
import { OverviewView } from "./overview.tsx";

// The report screens in every language, as a French,
// Spanish, Portuguese or German login sees them: the Overview, with its tiles,
// charts, top lists, devices and live activity, carries none of the reports'
// or the frame's English.

describe.each(["fr", "es", "pt", "de"] as const)("the Overview in %s", (locale) => {
    const render = () =>
        renderRoute(<OverviewView {...mockOverview("many")} />, {
            locale,
            path: "/projects/p1",
            source: "login",
        });
    const tr = (key: keyof NonNullable<ReturnType<typeof allMessages>["reports"]>) =>
        allMessages(locale).reports![key] as string;

    it("is headed and laid out in that language", () => {
        render();
        expect(screen.getByRole("heading", { level: 1 }).textContent).toBe(
            allMessages(locale).dashboard!.sectionOverview,
        );
        expect(screen.getByRole("heading", { name: tr("recentActivity") })).toBeInTheDocument();
    });

    it("leaves none of the reports' or the frame's English on the page", () => {
        const { container } = render();
        expect(englishLeft(container, locale, ["reports", "dashboard"])).toEqual([]);
    });

    it("has no accessibility violations", async () => {
        const { container } = render();
        await expectNoAxeViolations(container);
    });
});

// French counts zero as singular, English does not: the forms come
// from Intl.PluralRules, never from count === 1.
describe("a count of zero", () => {
    it("is singular in French and plural in English", () => {
        expect(
            createTranslator(
                "fr",
                allMessages("fr"),
                "reports",
            )("pagesMore", { count: 0, views: "0" }),
        ).toMatch(/^Et 0 page de plus/);
        expect(
            createTranslator(
                "en",
                allMessages("en"),
                "reports",
            )("pagesMore", { count: 0, views: "0" }),
        ).toMatch(/^And 0 more pages/);
        expect(
            createTranslator("fr", allMessages("fr"), "dashboard")("daysAgo", { count: 0 }),
        ).toBe("il y a 0 jour");
    });
});
