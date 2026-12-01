import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { ReportTable } from "../charts/report-table.tsx";
import { englishLeft } from "../i18n/english-left.ts";
import english from "../i18n/messages/en/dashboard.ts";
import { allMessages } from "../i18n/messages.server.ts";
import { expectNoAxeViolations } from "../lib/axe.ts";
import { renderRoute } from "../lib/render.tsx";
import { ACCOUNT, SITE } from "../lib/test-fixtures.ts";
import { Pagination } from "deasil-components";
import { Shell } from "./shell.tsx";

// The dashboard's frame in every language: the shell
// every screen sits in, a report table and the pages under it, rendered as a
// French, Spanish, Portuguese or German login sees them. No English sentence
// from the frame's catalog may be left on the page, unless it is rightly the
// same in that language.

const ROWS = [
    { value: "/pricing", label: "/pricing", count: 120, previous: 100 },
    { value: "/", label: "/", count: 80, previous: 0 },
];

// The screen's own words come from the page that uses the frame, so here they
// are the catalog's, in the language under test.
function Frame({ words }: { words: (key: keyof typeof english) => string }) {
    return (
        <Shell context={ACCOUNT} current={{ project: SITE, section: "overview" }}>
            <ReportTable
                caption={words("pagesTitle")}
                nameHeading={words("pagesName")}
                valueHeading={words("visitorsTitle")}
                rows={ROWS}
                denominator={200}
                previousTitle={words("previousDay")}
            />
            <Pagination
                aria-label={words("pagesTitle")}
                page={2}
                pages={3}
                onPageChange={() => {}}
            />
        </Shell>
    );
}

describe.each(["fr", "es", "pt", "de"] as const)("the dashboard's frame in %s", (locale) => {
    const t = (key: keyof typeof english) => allMessages(locale).dashboard![key] as string;
    const render = () =>
        renderRoute(<Frame words={t} />, { locale, path: "/projects/p1", source: "login" });

    it("names the project's sections in that language", () => {
        render();
        expect(screen.getByRole("link", { name: t("sectionOverview") })).toBeInTheDocument();
        expect(screen.getByRole("list", { name: t("reports") })).toBeInTheDocument();
    });

    it("leaves none of the frame's English on the page", () => {
        const { container } = render();
        expect(englishLeft(container, locale, ["dashboard", "common"])).toEqual([]);
    });

    it("has no accessibility violations", async () => {
        const { container } = render();
        await expectNoAxeViolations(container);
    });
});
