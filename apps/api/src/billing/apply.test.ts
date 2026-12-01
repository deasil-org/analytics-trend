import { randomUUID } from "node:crypto";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { prisma } from "../db.ts";
import { applyEvent } from "./apply.ts";
import type { BillingEvent } from "./provider.ts";

// Payment events are the only thing that moves an account onto or off a paid
// plan, and a delivery repeated changes nothing.

const NAME = "vitest-billing-apply";
let accountId = "";

const active = (id: string, plan: "growth" | "starter" = "growth"): BillingEvent => ({
    id,
    accountId,
    type: "subscription.active",
    plan,
    interval: "month",
    currency: "usd",
    renewsAt: new Date("2026-11-23T00:00:00Z"),
    customerId: `cus_${accountId}`,
    subscriptionId: "sub_1",
});

beforeEach(async () => {
    await prisma.account.deleteMany({ where: { name: NAME } });
    accountId = (await prisma.account.create({ data: { name: NAME } })).id;
});

afterAll(async () => {
    await prisma.account.deleteMany({ where: { name: NAME } });
    await prisma.$disconnect();
});

describe("applyEvent", () => {
    it("puts a trial account on the plan it paid for, with a billing plan change", async () => {
        expect(await applyEvent(active(randomUUID()))).toBe("applied");
        expect(await prisma.account.findUniqueOrThrow({ where: { id: accountId } })).toMatchObject({
            plan: "growth",
            billingStatus: "active",
            billingInterval: "month",
            billingCurrency: "usd",
            billingCustomerId: `cus_${accountId}`,
        });
        expect(
            await prisma.planChange.findMany({
                where: { accountId },
                select: { from: true, to: true, source: true },
            }),
        ).toEqual([{ from: "trial", to: "growth", source: "billing" }]);
    });

    it("applies a delivery once, however often it arrives", async () => {
        const id = randomUUID();
        await applyEvent(active(id));
        expect(await applyEvent(active(id))).toBe("duplicate");
        expect(await prisma.planChange.count({ where: { accountId } })).toBe(1);
    });

    it("ends the lifecycle of an account that pays partway through it", async () => {
        await prisma.account.update({
            where: { id: accountId },
            data: {
                lapsedAt: new Date("2026-08-01T00:00:00Z"),
                dataRemovedAt: new Date("2026-09-30T00:00:00Z"),
            },
        });
        await applyEvent(active(randomUUID()));
        expect(await prisma.account.findUniqueOrThrow({ where: { id: accountId } })).toMatchObject({
            lapsedAt: null,
            dataRemovedAt: null,
        });
    });

    it("marks a failed payment, and an ended subscription with the day it ended", async () => {
        await applyEvent(active(randomUUID()));
        await applyEvent({ id: randomUUID(), accountId, type: "payment.failed" });
        expect(
            (await prisma.account.findUniqueOrThrow({ where: { id: accountId } })).billingStatus,
        ).toBe("past_due");
        const endedAt = new Date("2026-12-23T00:00:00Z");
        await applyEvent({ id: randomUUID(), accountId, type: "subscription.ended", endedAt });
        expect(await prisma.account.findUniqueOrThrow({ where: { id: accountId } })).toMatchObject({
            billingStatus: "ended",
            lapsedAt: endedAt,
        });
    });

    it("says when the account is unknown", async () => {
        expect(await applyEvent({ ...active(randomUUID()), accountId: "no-such-account" })).toBe(
            "unknown-account",
        );
    });
});
