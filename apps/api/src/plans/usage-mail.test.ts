import { describe, expect, it } from "vitest";
import { resumeDay, resumesOn, usageMail, type UsageMailInput } from "./usage-mail.ts";

const BASE: UsageMailInput = {
    locale: "en",
    to: "admin@acme.test",
    accountName: "Acme",
    level: "80",
    plan: "starter",
    events: 85_000,
    resumesOn: new Date("2026-11-01T00:00:00Z"),
    fits: "starter",
    overLastMonth: false,
    appUrl: "https://app.test/",
};

describe("usageMail", () => {
    it("at 80% says nothing changes yet, and where the pause is", () => {
        const mail = usageMail(BASE);
        expect(mail.kind).toBe("usage");
        expect(mail.subject).toBe("Acme has used 80% of its events this month");
        expect(mail.text).toContain(
            "85,000 events this month, 80% of the 100,000 its Starter plan includes.",
        );
        expect(mail.text).toContain("collection pauses until November 1");
        expect(mail.text).toContain("https://app.test/account/usage");
        expect(mail.headers).toBeUndefined();
    });

    it("at 100% says events are still collected until the pause point", () => {
        const mail = usageMail({ ...BASE, level: "100", events: 104_000, fits: "growth" });
        expect(mail.subject).toBe("Acme is over its Starter plan's events");
        expect(mail.text).toContain("Events are still collected until 120,000.");
        expect(mail.text).not.toContain("last month");
    });

    it("names the plan that fits after two months over", () => {
        const mail = usageMail({
            ...BASE,
            level: "100",
            events: 104_000,
            fits: "growth",
            overLastMonth: true,
        });
        expect(mail.text).toContain(
            "It went over last month too. At this rate the Growth plan fits, with 500,000 events a month.",
        );
    });

    it("says when a paused account collects again", () => {
        const mail = usageMail({ ...BASE, level: "paused", events: 121_000, fits: "growth" });
        expect(mail.subject).toBe("Acme has paused collecting events");
        expect(mail.text).toContain(
            "New events are not stored until November 1, or until the account moves to a larger plan.",
        );
        expect(mail.text).toContain("Everything already collected is kept.");
    });

    it("tells a trial only about its pause", () => {
        const mail = usageMail({
            ...BASE,
            level: "paused",
            plan: "trial",
            events: 6_000_000,
            fits: "scale",
        });
        expect(mail.text).toContain("past the 6,000,000 where the free trial pauses collection");
        expect(mail.text).not.toContain("larger plan");
    });
});

describe("resumesOn", () => {
    it("is the first of the next month, in UTC", () => {
        expect(resumeDay("en", resumesOn(new Date("2026-10-01T00:00:00Z")))).toBe("November 1");
        expect(resumeDay("en", resumesOn(new Date("2026-12-01T00:00:00Z")))).toBe("January 1");
    });
});
