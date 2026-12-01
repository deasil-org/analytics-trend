import { describe, expect, it } from "vitest";
import { fakeEvent, signFake } from "./fake.ts";
import { providerFrom, type BillingEvent } from "./provider.ts";

// One interface for whichever provider is chosen;
// the fake stands in for it in development and tests.

const EVENT: BillingEvent = { id: "evt_1", accountId: "a1", type: "payment.failed" };

describe("providerFrom", () => {
    it("is no provider while BILLING_PROVIDER is unset", () => {
        expect(providerFrom({})).toBeNull();
    });

    it("gives the fake for development", () => {
        expect(providerFrom({ BILLING_PROVIDER: "fake" })?.name).toBe("fake");
    });

    it("refuses the fake in production", () => {
        expect(() => providerFrom({ BILLING_PROVIDER: "fake", NODE_ENV: "production" })).toThrow(
            "The fake billing provider is for development only",
        );
    });

    it("refuses a provider it has no adapter for", () => {
        expect(() => providerFrom({ BILLING_PROVIDER: "stripe" })).toThrow(
            'Unknown BILLING_PROVIDER "stripe"',
        );
    });
});

describe("the fake provider's webhook", () => {
    const provider = providerFrom({ BILLING_PROVIDER: "fake", BILLING_WEBHOOK_SECRET: "s3cret" })!;

    it("returns the event for a body it signed", async () => {
        const body = fakeEvent(EVENT);
        expect(
            await provider.webhook(body, { "x-fake-signature": signFake(body, "s3cret") }),
        ).toEqual(EVENT);
    });

    it("brings back an active event's dates as dates", async () => {
        const active: BillingEvent = {
            id: "evt_2",
            accountId: "a1",
            type: "subscription.active",
            plan: "growth",
            interval: "year",
            currency: "cad",
            renewsAt: new Date("2027-10-23T00:00:00Z"),
            customerId: "cus_1",
            subscriptionId: "sub_1",
        };
        const body = fakeEvent(active);
        expect(
            await provider.webhook(body, { "x-fake-signature": signFake(body, "s3cret") }),
        ).toEqual(active);
    });

    it("refuses a body signed with another secret", async () => {
        const body = fakeEvent(EVENT);
        expect(
            await provider.webhook(body, { "x-fake-signature": signFake(body, "wrong") }),
        ).toBeNull();
        expect(await provider.webhook(body, {})).toBeNull();
    });
});
