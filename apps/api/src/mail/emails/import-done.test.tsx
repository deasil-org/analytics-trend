import { describe, expect, it } from "vitest";
import { LOCALES } from "../../i18n/locale.ts";
import { importDoneMail, importFailedMail } from "../messages.ts";
import { axeViolations, renderEmail } from "./render-test.ts";

// The email an import's end sends every Admin: in each
// recipient's language, with the dates as that language writes them.

const DONE = {
    to: "a@b.test",
    projectName: "Acme Store",
    source: "ga4" as const,
    from: new Date("2021-03-01T00:00:00Z"),
    until: new Date("2024-01-31T00:00:00Z"),
    link: "https://app.test/projects/p1/import",
};

describe("importDoneMail", () => {
    it.each(LOCALES)("names the project, the source and the days in %s", async (locale) => {
        const mail = importDoneMail({
            locale,
            to: DONE.to,
            projectName: DONE.projectName,
            source: DONE.source,
            from: DONE.from,
            until: DONE.until,
            link: DONE.link,
            withheld: false,
        });
        expect(mail.kind).toBe("import");
        expect(mail.subject).toContain("Acme Store");
        expect(mail.subject).toContain("Google Analytics");
        const day = new Intl.DateTimeFormat(locale, {
            day: "numeric",
            month: "long",
            year: "numeric",
            timeZone: "UTC",
        }).format(DONE.until);
        expect(mail.text).toContain(day);
        expect(mail.text).toContain(DONE.link);
        const { html, document } = await renderEmail(mail.email!);
        expect(document.documentElement.getAttribute("lang")).toBe(locale);
        expect(await axeViolations(html)).toEqual([]);
    });

    it("says when Google withheld rows", () => {
        const base = {
            locale: "en" as const,
            to: DONE.to,
            projectName: DONE.projectName,
            source: DONE.source,
            from: DONE.from,
            until: DONE.until,
            link: DONE.link,
        };
        expect(importDoneMail({ ...base, withheld: true }).text).toMatch(/privacy/);
        expect(importDoneMail({ ...base, withheld: false }).text).not.toMatch(/privacy/);
    });
});

describe("importFailedMail", () => {
    it.each(LOCALES)("says why in %s", (locale) => {
        for (const error of [
            "importSignedOut",
            "importQuota",
            "importInterrupted",
            "importFailed",
        ] as const) {
            const mail = importFailedMail({
                locale,
                to: "a@b.test",
                projectName: "Acme Store",
                source: "fathom",
                error,
                link: DONE.link,
            });
            expect(mail.kind).toBe("import");
            expect(mail.subject).toContain("Fathom");
            expect(mail.text).toContain(DONE.link);
        }
    });
});
