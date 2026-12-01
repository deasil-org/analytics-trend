import type { ReactElement } from "react";
import { describe, expect, it } from "vitest";
import { eventsResumedMail, noEventsMail } from "../../notifications/no-events.ts";
import { renderEmail } from "./render-test.ts";

const NOTICE = {
    locale: "en" as const,
    to: "a@acme.test",
    projectName: "Acme Store",
    projectId: "p1",
    appUrl: "https://app.test/",
    unsubscribe: "https://app.test/unsubscribe/t",
};

async function links(element: ReactElement) {
    const { document } = await renderEmail(element);
    return {
        document,
        text: document.body.textContent!.replace(/\s+/g, " "),
        byText: Object.fromEntries(
            [...document.querySelectorAll("a")].map((a) => [a.textContent, a.getAttribute("href")]),
        ),
    };
}

describe("the no-events alert", () => {
    it("says since when, what usually causes it, and where to look", async () => {
        const page = await links(
            noEventsMail({
                ...NOTICE,
                accountName: "Acme",
                lastAt: new Date("2026-10-05T14:00:00Z"),
                timeZone: "UTC",
            }).email!,
        );
        expect(page.document.querySelector("h1")!.textContent).toBe("No events from Acme Store");
        expect(page.text).toMatch(/^\s*No events since Oct 5, 2026, 2:00 PM UTC\./);
        expect(page.text).toContain(
            "Acme Store, in Acme, has received no events since Oct 5, 2026, 2:00 PM UTC.",
        );
        expect(page.text).toContain("a write key that was rotated without updating the install");
        expect(page.byText["See the latest events"]).toBe("https://app.test/projects/p1/events");
        expect(page.byText["Setup and the write key"]).toBe("https://app.test/projects/p1/setup");
        expect(page.text).toContain("You will hear once more, when events arrive again.");
        expect(page.text).toContain(
            "You get this because the no-events alert is on for you in Acme.",
        );
        expect(page.byText["Turn it off"]).toBe("https://app.test/unsubscribe/t");
        expect(page.byText["Choose your emails"]).toBe("https://app.test/account/notifications");
    });
});

describe("the events-resumed notice", () => {
    it("says how long it was quiet, and opens the overview", async () => {
        const page = await links(
            eventsResumedMail({ ...NOTICE, accountName: "Acme", silentForMs: 51 * 3_600_000 })
                .email!,
        );
        expect(page.document.querySelector("h1")!.textContent).toBe("Events are arriving again");
        expect(page.text).toMatch(/^\s*After 2 days and 3 hours without any\./);
        expect(page.text).toContain(
            "Acme Store, in Acme, is receiving events again, after 2 days and 3 hours without any.",
        );
        expect(page.byText["Open Acme Store's overview"]).toBe("https://app.test/projects/p1");
        expect(page.byText["Turn it off"]).toBe("https://app.test/unsubscribe/t");
    });
});
