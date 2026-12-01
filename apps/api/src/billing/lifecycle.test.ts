import { describe, expect, it } from "vitest";
import { addMonths, collectionStopped, stageOf, type BillingAccount } from "./lifecycle.ts";

// An account with no plan, day by day: 30 days working,
// then 30 with collection stopped, then its data removed.

const day = (iso: string) => new Date(`${iso}T00:00:00Z`);
const OPENED = day("2026-11-01");
const TRIAL: BillingAccount = {
    plan: "trial",
    billingStatus: "none",
    trialEndsAt: day("2027-02-01"),
    lapsedAt: null,
    dataRemovedAt: null,
};

describe("addMonths", () => {
    it("adds months in UTC, clamping to the month's last day", () => {
        expect(addMonths(day("2027-01-31"), 3)).toEqual(day("2027-04-30"));
        expect(addMonths(day("2026-11-15"), 3)).toEqual(day("2027-02-15"));
    });
});

describe("stageOf", () => {
    it("is off before billing opens, whatever the account", () => {
        expect(stageOf(TRIAL, null, day("2027-06-01")).stage).toBe("off");
    });

    it("is the trial until it ends", () => {
        expect(stageOf(TRIAL, OPENED, day("2027-01-20"))).toEqual({
            stage: "trial",
            until: day("2027-02-01"),
        });
    });

    it("gives 30 days of grace from the trial's end", () => {
        expect(stageOf(TRIAL, OPENED, day("2027-02-01"))).toEqual({
            stage: "grace",
            until: day("2027-03-03"),
        });
        expect(stageOf(TRIAL, OPENED, day("2027-03-02")).stage).toBe("grace");
    });

    it("stops collection from day 30 to day 60", () => {
        expect(stageOf(TRIAL, OPENED, day("2027-03-03"))).toEqual({
            stage: "stopped",
            until: day("2027-04-02"),
        });
    });

    it("is removed from day 60 once the data is gone, and still stopped until then", () => {
        expect(stageOf(TRIAL, OPENED, day("2027-04-02")).stage).toBe("stopped");
        expect(
            stageOf({ ...TRIAL, dataRemovedAt: day("2027-04-02") }, OPENED, day("2027-04-03")),
        ).toEqual({ stage: "removed", until: null });
    });

    it("is paid while a subscription is active, whatever the dates", () => {
        expect(
            stageOf(
                { ...TRIAL, plan: "growth", billingStatus: "active" },
                OPENED,
                day("2027-09-01"),
            ).stage,
        ).toBe("paid");
    });

    it("is comped for a plan the operator set with no subscription", () => {
        expect(stageOf({ ...TRIAL, plan: "growth" }, OPENED, day("2027-09-01")).stage).toBe(
            "comped",
        );
    });

    it("lapses from the end of a subscription", () => {
        const ended = {
            ...TRIAL,
            plan: "starter",
            billingStatus: "ended",
            lapsedAt: day("2027-01-10"),
        };
        expect(stageOf(ended, OPENED, day("2027-01-20")).stage).toBe("grace");
    });
});

describe("collectionStopped", () => {
    it("is true only once collection has stopped", () => {
        expect(
            ["off", "trial", "paid", "comped", "grace", "stopped", "removed"].filter((stage) =>
                collectionStopped(stage as never),
            ),
        ).toEqual(["stopped", "removed"]);
    });
});
