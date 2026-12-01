import { describe, expect, it } from "vitest";
import { eventsResumedMail } from "../../notifications/no-events.ts";
import { weeklyReportMail, type ProjectWeek } from "../../notifications/weekly-report.ts";
import { confirmationMail } from "../messages.ts";
import { renderEmail } from "./render-test.ts";

// Found by the final review (email design branch): each pinned here.

const LONG = "x".repeat(80);
const WEEK = { monday: new Date("2026-10-05T00:00:00Z"), sunday: new Date("2026-10-11T00:00:00Z") };
const STORE: ProjectWeek = {
    id: "p1",
    name: "Acme Store",
    kind: "web",
    visitors: 10,
    previousVisitors: 5,
    events: 20,
    topEvents: [{ name: "page_view", count: 3 }],
    installs: 0,
    uninstalls: 0,
    sources: [{ value: "Google", visitors: 2 }],
    quiet: false,
};

function resumed(name = LONG) {
    return eventsResumedMail({
        locale: "en",
        to: "a@b.test",
        projectName: name,
        projectId: "p1",
        appUrl: "https://app.test",
        unsubscribe: "https://app.test/unsubscribe/t",
        accountName: name,
        silentForMs: 48 * 3_600_000,
    }).email!;
}

describe("a long unbroken name", () => {
    it("wraps inside the button and the footer rather than widening the email", async () => {
        const { document } = await renderEmail(resumed());
        const button = document.querySelector("a[class*='at-button']")!;
        expect(button.getAttribute("style")).toMatch(/overflow-wrap:\s*anywhere/);
        const footer = [...document.querySelectorAll("p")].find((p) =>
            p.textContent!.startsWith("You get this because"),
        )!;
        expect(footer.getAttribute("style")).toMatch(/overflow-wrap:\s*anywhere/);
    });
});

describe("footer links", () => {
    it("are underlined, so they do not rely on colour alone", async () => {
        for (const email of [
            resumed("Acme"),
            confirmationMail({ locale: "en", to: "a@b.test", link: "https://app.test/c/x" }).email!,
        ]) {
            const { document } = await renderEmail(email);
            const footer = [...document.querySelectorAll("p")].find((p) =>
                /^(You get this|Sent by)/.test(p.textContent!),
            )!;
            const links = [...footer.querySelectorAll("a")];
            expect(links.length).toBeGreaterThan(0);
            for (const link of links)
                expect(link.getAttribute("style"), link.textContent!).toMatch(
                    /text-decoration(-line)?:\s*underline/,
                );
        }
    });
});

describe("a project's heading", () => {
    it("reads its name and kind as separate words", async () => {
        const mail = weeklyReportMail({
            locale: "en",
            to: "a@b.test",
            accountName: "Acme",
            week: WEEK,
            projects: [STORE],
            appUrl: "https://app.test",
            unsubscribe: "https://app.test/u",
        });
        const { document } = await renderEmail(mail.email!);
        expect(document.querySelector("h2")!.textContent).toBe("Acme Store Website");
    });
});

describe("spacing Outlook keeps", () => {
    // Outlook's Word engine ignores padding and margin on a <table>; it keeps
    // them on a cell. So no table carries either, but for centring.
    it("puts no padding or margin on a table", async () => {
        const mail = weeklyReportMail({
            locale: "en",
            to: "a@b.test",
            accountName: "Acme",
            week: WEEK,
            projects: [STORE, { ...STORE, id: "p2", quiet: true }],
            appUrl: "https://app.test",
            unsubscribe: "https://app.test/u",
        });
        for (const email of [mail.email!, resumed("Acme")]) {
            const { document } = await renderEmail(email);
            const spaced = [...document.querySelectorAll("table[style]")]
                .map((table) => table.getAttribute("style")!)
                .filter(
                    (style) =>
                        /(^|;)\s*padding[^:]*:\s*(?!0(px)?\s*(;|$))/.test(style) ||
                        /(^|;)\s*margin[^:]*:\s*(?!0(px)?\s*(;|$)|0 auto)/.test(style),
                );
            expect(spaced).toEqual([]);
        }
    });
});
