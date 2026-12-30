import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import { prisma } from "../db.ts";
import { recordingSender } from "./record.ts";
import type { Mail } from "./send.ts";

// Every email the product sends is recorded, and whether a provider took it.
// Never its body or its link: the link
// carries a token.

const DOMAIN = "@record.test";
const clean = async () => {
    await prisma.emailLog.deleteMany({ where: { to: { endsWith: DOMAIN } } });
    await prisma.user.deleteMany({ where: { email: { endsWith: DOMAIN } } });
};
beforeEach(clean);
afterAll(async () => {
    await clean();
    await prisma.$disconnect();
});

const mail = (to: string, extra: Partial<Mail> = {}): Mail => ({
    to,
    locale: "en",
    subject: "Confirm your email for AnalyticsTrend",
    text: "secret link https://app.example/confirm-email/TOKEN",
    kind: "confirmation",
    ...extra,
});
const log = { error: vi.fn() };
const rows = () =>
    prisma.emailLog.findMany({
        where: { to: { endsWith: DOMAIN } },
        orderBy: { createdAt: "asc" },
    });

describe("recordingSender", () => {
    it("records a sent email against its login, and nothing of its body", async () => {
        const user = await prisma.user.create({
            data: { email: `pat${DOMAIN}`, passwordHash: "x" },
        });
        const send = recordingSender(async () => "sent", log);
        expect(await send(mail(`Pat${DOMAIN}`))).toBe("sent");
        const [row] = await rows();
        expect(row).toMatchObject({
            to: `pat${DOMAIN}`,
            userId: user.id,
            kind: "confirmation",
            outcome: "sent",
            late: false,
            error: null,
            operatorId: null,
        });
        expect(JSON.stringify(row)).not.toContain("TOKEN");
    });

    it("records a logged email when there is no provider", async () => {
        await recordingSender(async () => "logged", log)(mail(`nobody${DOMAIN}`));
        expect((await rows())[0]).toMatchObject({ outcome: "logged", userId: null });
    });

    it("records a suppressed email as suppressed", async () => {
        expect(await recordingSender(async () => "suppressed", log)(mail(`held${DOMAIN}`))).toBe(
            "suppressed",
        );
        expect((await rows())[0]).toMatchObject({ outcome: "suppressed", error: null });
    });

    it("records a refusal with the provider's words cut to 200 characters, and rethrows", async () => {
        const send = recordingSender(async () => {
            throw new Error(`550 ${"x".repeat(300)}`);
        }, log);
        await expect(
            send(mail(`refused${DOMAIN}`, { late: true, operatorId: "op-1" })),
        ).rejects.toThrow("550");
        const [row] = await rows();
        expect(row).toMatchObject({ outcome: "failed", late: true, operatorId: "op-1" });
        expect(row!.error).toHaveLength(200);
    });

    it("still sends when the record cannot be written, and logs no address", async () => {
        const spy = vi.spyOn(prisma.emailLog, "create").mockRejectedValueOnce(new Error("db down"));
        const errors = { error: vi.fn() };
        try {
            expect(await recordingSender(async () => "sent", errors)(mail(`db${DOMAIN}`))).toBe(
                "sent",
            );
        } finally {
            spy.mockRestore();
        }
        expect(errors.error).toHaveBeenCalledTimes(1);
        const [details, message] = errors.error.mock.calls[0]!;
        expect(message).toBe("email not recorded");
        expect(JSON.stringify(details)).not.toContain(DOMAIN);
    });
});
