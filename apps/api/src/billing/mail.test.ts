import { describe, expect, it } from "vitest";
import { billingMail, type BillingMailKind } from "./mail.ts";

// The billing emails: service email to an account's admins,
// each linking to Billing.

const day = (iso: string) => new Date(`${iso}T00:00:00Z`);
const mail = (kind: BillingMailKind, date = day("2026-03-03")) =>
    billingMail({
        locale: "en",
        to: "admin@acme.test",
        accountName: "Acme",
        kind,
        date,
        appUrl: "https://app.test/",
    });

describe("billingMail", () => {
    it("names each email by what happened", () => {
        expect(mail("trial-ending", day("2026-02-01")).subject).toBe(
            "Acme's free trial ends on February 1, 2026",
        );
        expect(mail("trial-ended").subject).toBe("Acme's free trial has ended");
        expect(mail("stopped").subject).toBe("Acme has stopped collecting events");
        expect(mail("final-warning", day("2026-04-02")).subject).toBe(
            "Acme's data will be removed on April 2, 2026",
        );
        expect(mail("removed").subject).toBe("Acme's data has been removed");
        expect(mail("welcome-back").subject).toBe("Acme is still sending events");
        expect(mail("payment-failed").subject).toBe("A payment for Acme did not go through");
    });

    it("says how long everything keeps working after the trial", () => {
        expect(mail("trial-ended", day("2026-03-03")).text).toContain(
            "Everything keeps working until March 3, 2026",
        );
    });

    it("says the reports keep what was collected once collection stops", () => {
        expect(mail("stopped").text).toContain("Your reports keep everything collected so far");
    });

    it("says the projects and write keys stay when the data goes", () => {
        expect(mail("final-warning").text).toContain("Your projects and write keys stay");
        expect(mail("removed").text).toContain("Your projects and write keys stay");
    });

    it("says choosing a plan starts collecting into the same projects", () => {
        expect(mail("welcome-back").text).toContain(
            "Choose a plan and collection starts again in the same projects",
        );
    });

    it("links to Billing, as service email with no unsubscribe", () => {
        const each = mail("stopped");
        expect(each.kind).toBe("billing");
        expect(each.text).toContain("https://app.test/account/billing");
        expect(each.headers).toBeUndefined();
    });
});
