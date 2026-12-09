import { afterAll, afterEach, beforeEach, describe, expect, it } from "vitest";
import { prisma } from "../db.ts";
import { addMonths } from "./lifecycle.ts";
import { openBilling, trialEndFor } from "./open.ts";
import { providerFrom } from "./provider.ts";

// The one switch that turns billing on. The only test that writes the real
// switch, and it puts it back: other files run at the same time and read it.

const PREFIX = "vitest-billing-open";
const NOW = new Date("2026-11-01T12:00:00Z");
const fake = providerFrom({ BILLING_PROVIDER: "fake" });

async function clean() {
    await prisma.billingSettings.deleteMany({});
    await prisma.account.deleteMany({ where: { name: { startsWith: PREFIX } } });
    await prisma.user.deleteMany({ where: { email: { endsWith: "@billing-open.test" } } });
}

beforeEach(clean);
afterEach(clean);
afterAll(() => prisma.$disconnect());

describe("openBilling", () => {
    it("refuses without a provider, and leaves billing off", async () => {
        expect(await openBilling({ now: NOW, provider: null })).toEqual({
            ok: false,
            error: "Configure BILLING_PROVIDER before opening billing",
        });
        expect(await prisma.billingSettings.count()).toBe(0);
    });

    it("ends trials three months on, and leaves comped and demo accounts alone", async () => {
        const trial = await prisma.account.create({ data: { name: `${PREFIX}-trial` } });
        const comped = await prisma.account.create({
            data: { name: `${PREFIX}-comped`, plan: "growth" },
        });
        const demo = await prisma.account.create({ data: { name: `${PREFIX}-demo` } });
        await prisma.project.create({
            data: {
                name: "demo",
                kind: "web",
                writeKey: `wk_${PREFIX}_demo`,
                accountId: demo.id,
                isDemo: true,
            },
        });

        const result = await openBilling({ now: NOW, provider: fake });
        expect(result).toMatchObject({ ok: true, openedAt: NOW });

        const after = async (id: string) => prisma.account.findUniqueOrThrow({ where: { id } });
        expect((await after(trial.id)).trialEndsAt).toEqual(addMonths(NOW, 3));
        expect((await after(comped.id)).trialEndsAt).toBeNull();
        expect((await after(demo.id)).trialEndsAt).toBeNull();
    });

    it("keeps the first moment when opened again, changing nothing", async () => {
        await openBilling({ now: NOW, provider: fake });
        const late = await prisma.account.create({ data: { name: `${PREFIX}-late` } });
        const again = await openBilling({ now: new Date("2026-12-01T00:00:00Z"), provider: fake });
        expect(again).toEqual({ ok: true, openedAt: NOW, trials: 0 });
        expect(
            (await prisma.account.findUniqueOrThrow({ where: { id: late.id } })).trialEndsAt,
        ).toBeNull();
    });
});

describe("trialEndFor", () => {
    it("is no end before billing opens, and three months after it", async () => {
        expect(await trialEndFor(NOW)).toBeNull();
        await openBilling({ now: NOW, provider: fake });
        const later = new Date("2027-01-31T09:00:00Z");
        expect(await trialEndFor(later)).toEqual(addMonths(later, 3));
    });
});

