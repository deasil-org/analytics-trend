import { describe, expect, it } from "vitest";
import { weeklyReportMail, type ProjectWeek } from "../../notifications/weekly-report.ts";
import { renderEmail } from "./render-test.ts";
import { weekChange } from "./weekly-report.tsx";

const WEEK = { monday: new Date("2026-10-05T00:00:00Z"), sunday: new Date("2026-10-11T00:00:00Z") };
const STORE: ProjectWeek = {
    id: "p1",
    name: "Acme Store",
    kind: "web",
    visitors: 2481,
    previousVisitors: 2103,
    events: 9320,
    topEvents: [
        { name: "page_view", count: 7040 },
        { name: "add_to_cart", count: 611 },
    ],
    installs: 0,
    uninstalls: 0,
    sources: [
        { value: "Google", visitors: 1102 },
        { value: "Direct", visitors: 804 },
    ],
    quiet: false,
};
const CLIPPER: ProjectWeek = {
    id: "p2",
    name: "Acme Clipper",
    kind: "extension",
    visitors: 612,
    previousVisitors: null,
    events: 3100,
    topEvents: [{ name: "popup_opened", count: 2900 }],
    installs: 48,
    uninstalls: 11,
    sources: [],
    quiet: false,
};
const BLOG: ProjectWeek = {
    ...STORE,
    id: "p3",
    name: "Acme Blog",
    visitors: 0,
    previousVisitors: 0,
    events: 0,
    topEvents: [],
    sources: [],
    quiet: true,
};

async function report(projects: ProjectWeek[]) {
    const mail = weeklyReportMail({
        locale: "en",
        to: "a@acme.test",
        accountName: "Acme",
        week: WEEK,
        projects,
        appUrl: "https://app.test",
        unsubscribe: "https://app.test/unsubscribe/t",
    });
    const { document } = await renderEmail(mail.email!);
    return { document, text: words(document) };
}

// The report's text as a reader meets it: every text node, in order, one space
// apart, so a label and its figure in separate cells read "Visitors 2,481".
function words(document: Document): string {
    const walker = document.createTreeWalker(document.body, 4 /* NodeFilter.SHOW_TEXT */);
    const parts: string[] = [];
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
        const value = node.nodeValue!.replace(/\s+/g, " ").trim();
        if (value) parts.push(value);
    }
    return parts.join(" ");
}

describe("weekChange", () => {
    it("says the change in words, and nothing without a week before", () => {
        expect(weekChange(2481, 2103)).toEqual({
            direction: "up",
            words: "up 18% on the week before",
        });
        expect(weekChange(96, 100)).toEqual({
            direction: "down",
            words: "down 4% on the week before",
        });
        expect(weekChange(100, 100)).toEqual({
            direction: "same",
            words: "the same as the week before",
        });
        expect(weekChange(5, null)).toBeNull();
        expect(weekChange(5, 0)).toBeNull();
    });
});

describe("the weekly report", () => {
    it("heads the week with the account and the range in UTC days", async () => {
        const page = await report([STORE]);
        expect(page.document.querySelector("h1")!.textContent).toBe("Your week at Acme");
        expect(page.text).toContain(
            "October 5 to October 11, 2026 · days in UTC, as on your dashboard",
        );
        expect(page.text).toMatch(/^\s*1 project, October 5 to October 11, 2026/);
    });

    it("gives a website its visitors with the change, events, top events and top sources", async () => {
        const page = await report([STORE]);
        const card = [...page.document.querySelectorAll("h2")].find((h) =>
            h.textContent!.startsWith("Acme Store"),
        )!;
        expect(card.textContent).toContain("Website");
        expect(page.text).toContain("Visitors 2,481 ▲ up 18% on the week before");
        expect(page.text).toContain("Events 9,320");
        expect(page.text).toContain("Top sources Google 1,102 Direct 804");
        expect(page.text).toContain("Top events page_view 7,040 add_to_cart 611");
        const open = [...page.document.querySelectorAll("a")].find(
            (a) => a.textContent === "Open Acme Store's week →",
        )!;
        expect(open.getAttribute("href")).toBe(
            "https://app.test/projects/p1?from=2026-10-05&to=2026-10-11",
        );
        // Words wrap between words; only a bare address may break anywhere.
        expect(open.getAttribute("style")).not.toMatch(/break-all/);
    });

    it("gives an extension its users, installs and uninstalls, and no change without a week before", async () => {
        const page = await report([CLIPPER]);
        expect(page.text).toContain("Browser extension");
        expect(page.text).toContain("Users 612");
        expect(page.text).not.toContain("on the week before");
        expect(page.text).toContain("Installs · Uninstalls 48 · 11");
        expect(page.text).not.toContain("Top sources");
    });

    it("gives a quiet project a small card that says so", async () => {
        const page = await report([STORE, BLOG]);
        expect(page.text).toMatch(/Acme Blog Website No events this week\./);
        expect(page.document.querySelectorAll("h2")).toHaveLength(2);
        expect(page.text).toMatch(/^\s*2 projects,/);
    });

    it("ends with why it came, and how to stop it", async () => {
        const page = await report([STORE]);
        expect(page.text).toContain(
            "You get this because you turned on the weekly report for Acme.",
        );
        const byText = Object.fromEntries(
            [...page.document.querySelectorAll("a")].map((a) => [
                a.textContent,
                a.getAttribute("href"),
            ]),
        );
        expect(byText["Turn it off"]).toBe("https://app.test/unsubscribe/t");
        expect(byText["Choose your emails"]).toBe("https://app.test/account/notifications");
    });
});
