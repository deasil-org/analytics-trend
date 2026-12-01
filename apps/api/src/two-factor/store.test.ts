import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { prisma } from "../db.ts";
import {
    factorOf,
    recordStep,
    recoveryCodesLeft,
    removeFactor,
    replaceRecoveryCodes,
    saveFactor,
    useRecoveryCode,
} from "./store.ts";

// What a login keeps of its second factor: the secret,
// sealed; recovery codes, hashed; and every reset, as its record.

const DOMAIN = "@two-factor-store.test";

async function clean() {
    await prisma.user.deleteMany({ where: { email: { endsWith: DOMAIN } } });
}
beforeEach(clean);
afterAll(async () => {
    await clean();
    await prisma.$disconnect();
});

const login = (name = "pat") =>
    prisma.user.create({ data: { email: `${name}${DOMAIN}`, passwordHash: "x" } });

describe("a login's second factor", () => {
    it("saving a factor returns ten codes and seals the secret", async () => {
        const user = await login();
        const codes = await saveFactor(user.id, "JBSWY3DPEHPK3PXP");
        expect(codes).toHaveLength(10);

        const stored = await prisma.user.findUniqueOrThrow({ where: { id: user.id } });
        expect(stored.totpSecret).not.toContain("JBSWY3DPEHPK3PXP");
        expect(stored.secondFactorChangedAt).not.toBeNull();
        expect(stored.trustResetAt).not.toBeNull();
        expect(await factorOf(user.id)).toMatchObject({
            secret: "JBSWY3DPEHPK3PXP",
            lastStep: null,
        });
        expect(await recoveryCodesLeft(user.id)).toBe(10);
    });

    it("a login without one has none", async () => {
        const user = await login();
        expect(await factorOf(user.id)).toBeNull();
    });

    it("a recovery code works once", async () => {
        const user = await login();
        const [code] = await saveFactor(user.id, "JBSWY3DPEHPK3PXP");
        expect(await useRecoveryCode(user.id, code!.toUpperCase())).toBe(true);
        expect(await useRecoveryCode(user.id, code!)).toBe(false);
        expect(await recoveryCodesLeft(user.id)).toBe(9);
    });

    it("a recovery code belongs to its own login", async () => {
        const pat = await login("pat");
        const sam = await login("sam");
        const [code] = await saveFactor(pat.id, "JBSWY3DPEHPK3PXP");
        await saveFactor(sam.id, "JBSWY3DPEHPK3PXQ");
        expect(await useRecoveryCode(sam.id, code!)).toBe(false);
    });

    it("new recovery codes void the old", async () => {
        const user = await login();
        const [old] = await saveFactor(user.id, "JBSWY3DPEHPK3PXP");
        const fresh = await replaceRecoveryCodes(user.id);
        expect(await useRecoveryCode(user.id, old!)).toBe(false);
        expect(await useRecoveryCode(user.id, fresh[0]!)).toBe(true);
    });

    it("recording a step refuses the same or an earlier step", async () => {
        const user = await login();
        await saveFactor(user.id, "JBSWY3DPEHPK3PXP");
        expect(await recordStep(user.id, 100)).toBe(true);
        expect(await recordStep(user.id, 100)).toBe(false);
        expect(await recordStep(user.id, 99)).toBe(false);
        expect(await recordStep(user.id, 101)).toBe(true);
    });

    it("removing a factor clears it, its codes and records who", async () => {
        const admin = await login("admin");
        const user = await login();
        await saveFactor(user.id, "JBSWY3DPEHPK3PXP");
        const before = (await prisma.user.findUniqueOrThrow({ where: { id: user.id } }))
            .secondFactorChangedAt!;

        await removeFactor(user.id, { kind: "admin", byUserId: admin.id });

        expect(await factorOf(user.id)).toBeNull();
        expect(await recoveryCodesLeft(user.id)).toBe(0);
        const after = await prisma.user.findUniqueOrThrow({ where: { id: user.id } });
        expect(after.secondFactorChangedAt!.getTime()).toBeGreaterThanOrEqual(before.getTime());
        expect(await prisma.twoFactorReset.findMany({ where: { userId: user.id } })).toEqual([
            expect.objectContaining({
                kind: "admin",
                byUserId: admin.id,
                doneAt: expect.any(Date),
            }),
        ]);
    });
});
