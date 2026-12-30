import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import { resetPassword } from "../accounts/password-reset.ts";
import { prisma } from "../db.ts";
import { recordingSender } from "../mail/record.ts";
import type { Mail } from "../mail/send.ts";
import { sendConfirmationByHand, sendResetByHand } from "./send-by-hand.ts";

// An operator sends a confirmation or a reset on purpose, past the limits
// that protect a stranger's inbox, with the apology only when the last link
// never arrived.

// Seeded links and records are dated on or after October 5, 2026. The
// catch-up command's test runs in parallel and mails every login whose links
// all predate that day, so earlier dates would let each file change the
// other's logins.
const DOMAIN = "@by-hand.test";
const NOW = new Date("2026-10-06T12:00:00Z");
const APP_URL = "https://app.example";
const at = (iso: string) => new Date(iso);
const log = { error: vi.fn() };

async function clean() {
    await prisma.emailLog.deleteMany({ where: { to: { endsWith: DOMAIN } } });
    await prisma.user.deleteMany({ where: { email: { endsWith: DOMAIN } } });
}
beforeEach(clean);
afterAll(async () => {
    await clean();
    await prisma.$disconnect();
});

let outbox: Mail[] = [];
beforeEach(() => {
    outbox = [];
});
const sendMail = recordingSender(async (mail) => (outbox.push(mail), "sent" as const), log);

let hashes = 0;
const hash = () => `by-hand-${++hashes}-${Math.random()}`;

function login(name: string, data: { emailConfirmedAt?: Date; isOperator?: boolean } = {}) {
    return prisma.user.create({ data: { email: `${name}${DOMAIN}`, passwordHash: "x", ...data } });
}
function confirmationLink(userId: string, createdAt: Date) {
    return prisma.emailConfirmation.create({
        data: {
            userId,
            tokenHash: hash(),
            createdAt,
            expiresAt: new Date(createdAt.getTime() + 7 * 86_400_000),
        },
    });
}
function resetLink(userId: string, createdAt: Date, usedAt?: Date) {
    return prisma.passwordResetToken.create({
        data: {
            userId,
            tokenHash: hash(),
            createdAt,
            usedAt,
            expiresAt: new Date(createdAt.getTime() + 3_600_000),
        },
    });
}

describe("sendConfirmationByHand", () => {
    it("uses the apology when the latest link never arrived, past the daily limit", async () => {
        const op = await login("op", { isOperator: true });
        const user = await login("pat");
        for (const hour of [8, 9, 10])
            await confirmationLink(
                user.id,
                at(`2026-10-06T${String(hour).padStart(2, "0")}:00:00Z`),
            );

        const result = await sendConfirmationByHand({
            userId: user.id,
            operatorId: op.id,
            sendMail,
            appUrl: APP_URL,
            now: NOW,
        });

        expect(result).toEqual({ ok: true, outcome: "sent", error: null, to: user.email });
        expect(outbox[0]!.text).toContain("never reached you");
        expect(outbox[0]!.text).toContain("October 6, 2026");
        expect(outbox[0]).toMatchObject({ late: true, operatorId: op.id });
        expect(await prisma.emailLog.findFirst({ where: { userId: user.id } })).toMatchObject({
            operatorId: op.id,
            late: true,
        });
    });

    it("uses the usual wording when the latest link was delivered", async () => {
        const op = await login("op", { isOperator: true });
        const user = await login("pat");
        await confirmationLink(user.id, at("2026-10-05T09:00:00Z"));
        await prisma.emailLog.create({
            data: {
                to: user.email,
                userId: user.id,
                kind: "confirmation",
                outcome: "sent",
                createdAt: at("2026-10-05T09:00:01Z"),
            },
        });

        await sendConfirmationByHand({
            userId: user.id,
            operatorId: op.id,
            sendMail,
            appUrl: APP_URL,
            now: NOW,
        });

        expect(outbox[0]!.text).not.toContain("never reached you");
        expect(outbox[0]!.late).toBeFalsy();
    });

    it("reports a suppressed address as suppressed, and records it", async () => {
        const op = await login("op", { isOperator: true });
        const user = await login("pat");
        const held = recordingSender(async () => "suppressed", log);

        const result = await sendConfirmationByHand({
            userId: user.id,
            operatorId: op.id,
            sendMail: held,
            appUrl: APP_URL,
            now: NOW,
        });

        expect(result).toEqual({ ok: true, outcome: "suppressed", error: null, to: user.email });
        expect(await prisma.emailLog.findFirst({ where: { userId: user.id } })).toMatchObject({
            outcome: "suppressed",
        });
    });

    it("refuses an address that is already confirmed", async () => {
        const op = await login("op", { isOperator: true });
        const user = await login("pat", { emailConfirmedAt: at("2026-10-01T00:00:00Z") });
        expect(
            await sendConfirmationByHand({
                userId: user.id,
                operatorId: op.id,
                sendMail,
                appUrl: APP_URL,
                now: NOW,
            }),
        ).toEqual({
            ok: false,
            status: 409,
            error: "That address is already confirmed",
        });
        expect(outbox).toEqual([]);
    });

    it("answers 404 for a login that no longer exists", async () => {
        const op = await login("op", { isOperator: true });
        expect(
            await sendConfirmationByHand({
                userId: "gone",
                operatorId: op.id,
                sendMail,
                appUrl: APP_URL,
                now: NOW,
            }),
        ).toEqual({
            ok: false,
            status: 404,
            error: "No such login",
        });
    });

    it("reports a refusal in the provider's words", async () => {
        const op = await login("op", { isOperator: true });
        const user = await login("pat");
        const refusing = recordingSender(async () => {
            throw new Error("550 mailbox unavailable");
        }, log);
        expect(
            await sendConfirmationByHand({
                userId: user.id,
                operatorId: op.id,
                sendMail: refusing,
                appUrl: APP_URL,
                now: NOW,
            }),
        ).toEqual({
            ok: true,
            outcome: "failed",
            error: "550 mailbox unavailable",
            to: user.email,
        });
    });
});

describe("sendResetByHand", () => {
    it("sends a link that still works after 23 hours, past the hourly limit", async () => {
        const op = await login("op", { isOperator: true });
        const user = await login("pat", { emailConfirmedAt: at("2026-10-01T00:00:00Z") });
        for (const minute of [10, 20, 30]) {
            const token = await resetLink(user.id, at(`2026-10-06T11:${minute}:00Z`));
            // Recorded as sent, so these are delivered resets, not late ones.
            await prisma.emailLog.create({
                data: {
                    to: user.email,
                    userId: user.id,
                    kind: "reset",
                    outcome: "sent",
                    createdAt: new Date(token.createdAt.getTime() + 1000),
                },
            });
        }

        const result = await sendResetByHand({
            userId: user.id,
            operatorId: op.id,
            sendMail,
            appUrl: APP_URL,
            now: NOW,
        });

        expect(result).toMatchObject({ ok: true, outcome: "sent" });
        expect(outbox[0]!.text).toContain("within the next 24 hours");
        expect(outbox[0]!.late).toBeFalsy();
        const token = /token=([A-Za-z0-9_-]+)/.exec(outbox[0]!.text)![1]!;
        expect(
            await resetPassword(
                token,
                "a-brand-new-password",
                new Date(NOW.getTime() + 23 * 3_600_000),
            ),
        ).toEqual({ ok: true });
    });

    it("apologises when the latest reset asked for never arrived and was never completed", async () => {
        const op = await login("op", { isOperator: true });
        const user = await login("pat");
        await resetLink(user.id, at("2026-10-05T20:00:00Z"));

        await sendResetByHand({
            userId: user.id,
            operatorId: op.id,
            sendMail,
            appUrl: APP_URL,
            now: NOW,
        });

        expect(outbox[0]).toMatchObject({ late: true, operatorId: op.id });
        expect(outbox[0]!.text).toContain("October 5, 2026");
    });

    it("uses the usual wording when the latest reset was completed", async () => {
        const op = await login("op", { isOperator: true });
        const user = await login("pat");
        await resetLink(user.id, at("2026-10-05T20:00:00Z"), at("2026-10-05T20:05:00Z"));

        await sendResetByHand({
            userId: user.id,
            operatorId: op.id,
            sendMail,
            appUrl: APP_URL,
            now: NOW,
        });

        expect(outbox[0]!.late).toBeFalsy();
    });

    it("answers 404 for a login that no longer exists", async () => {
        const op = await login("op", { isOperator: true });
        expect(
            await sendResetByHand({
                userId: "gone",
                operatorId: op.id,
                sendMail,
                appUrl: APP_URL,
                now: NOW,
            }),
        ).toEqual({
            ok: false,
            status: 404,
            error: "No such login",
        });
    });
});
