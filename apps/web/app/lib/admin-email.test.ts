import { describe, expect, it } from "vitest";
import { emailStateText, handResultText, historyOutcomeText } from "./admin-email.ts";

describe("emailStateText", () => {
    it("words each state, in the operator's zone", () => {
        const at = "2026-10-06T18:02:00.000Z";
        expect(emailStateText({ status: "sent", at, error: null }, "America/Toronto")).toBe(
            "Sent Oct 6, 2026, 2:02 PM EDT",
        );
        expect(emailStateText({ status: "failed", at, error: "550 no" }, "UTC")).toBe(
            "Failed Oct 6, 2026, 6:02 PM UTC: 550 no",
        );
        expect(emailStateText({ status: "failed", at, error: null }, "UTC")).toBe(
            "Failed Oct 6, 2026, 6:02 PM UTC",
        );
        expect(emailStateText({ status: "logged", at, error: null }, "UTC")).toBe(
            "Not sent: mail was off, Oct 6, 2026, 6:02 PM UTC",
        );
        expect(emailStateText({ status: "suppressed", at, error: null }, "UTC")).toBe(
            "Not sent: address on the do-not-send list, Oct 6, 2026, 6:02 PM UTC",
        );
        expect(emailStateText({ status: "not-recorded", at, error: null }, "UTC")).toBe(
            "Not recorded",
        );
        expect(emailStateText(null, "UTC")).toBe("—");
    });
});

describe("handResultText", () => {
    it("says what happened", () => {
        expect(handResultText({ ok: true, outcome: "sent", error: null, to: "a@b.test" })).toBe(
            "Sent to a@b.test.",
        );
        expect(handResultText({ ok: true, outcome: "logged", error: null, to: "a@b.test" })).toBe(
            "Not sent: mail is off. The link is in the server log.",
        );
        expect(
            handResultText({ ok: true, outcome: "suppressed", error: null, to: "a@x.test" }),
        ).toBe("Not sent: a@x.test is on the do-not-send list.");
        expect(
            handResultText({ ok: true, outcome: "failed", error: "550 no", to: "a@b.test" }),
        ).toBe("The provider refused it: 550 no");
        expect(handResultText({ ok: true, outcome: "failed", error: null, to: "a@b.test" })).toBe(
            "Not sent.",
        );
    });
});

describe("historyOutcomeText", () => {
    it("words a recorded send", () => {
        expect(historyOutcomeText({ outcome: "sent", error: null })).toBe("Sent");
        expect(historyOutcomeText({ outcome: "logged", error: null })).toBe(
            "Not sent: mail was off",
        );
        expect(historyOutcomeText({ outcome: "suppressed", error: null })).toBe(
            "Not sent: address on the do-not-send list",
        );
        expect(historyOutcomeText({ outcome: "failed", error: "550 no" })).toBe("Failed: 550 no");
    });
});
