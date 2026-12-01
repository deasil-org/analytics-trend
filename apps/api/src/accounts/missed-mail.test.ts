import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import { prisma } from "../db.ts";
import type { Mail } from "../mail/send.ts";
import { confirmEmail } from "./email-confirmation.ts";
import { findMissedMail, sendMissedMail } from "./missed-mail.ts";
import { resetPassword } from "./password-reset.ts";

// Before a mail provider was configured, every confirmation and reset link
// went to the server log instead of an inbox. This finds the people still
// waiting on one, and sends each a fresh link once, saying why it is late.

const DOMAIN = "@missed.test";
const BEFORE = new Date("2026-10-05T00:00:00Z");
const NOW = new Date("2026-10-06T12:00:00Z");
const APP_URL = "https://app.example";

async function clean() {
    await prisma.user.deleteMany({ where: { email: { endsWith: DOMAIN } } });
}

beforeEach(clean);
afterAll(async () => {
    await clean();
    await prisma.$disconnect();
});

async function login(
    name: string,
    data: { emailConfirmedAt?: Date; passwordChangedAt?: Date } = {},
) {
    return prisma.user.create({ data: { email: `${name}${DOMAIN}`, passwordHash: "x", ...data } });
}

const at = (iso: string) => new Date(iso);
let tokenCount = 0;
const hash = () => `missed-test-${++tokenCount}-${Math.random()}`;

async function confirmationLink(userId: string, createdAt: Date, usedAt?: Date) {
    await prisma.emailConfirmation.create({
        data: {
            userId,
            tokenHash: hash(),
            createdAt,
            expiresAt: new Date(createdAt.getTime() + 7 * 86_400_000),
            usedAt,
        },
    });
}

async function resetLink(userId: string, createdAt: Date, usedAt?: Date) {
    await prisma.passwordResetToken.create({
        data: {
            userId,
            tokenHash: hash(),
            createdAt,
            expiresAt: new Date(createdAt.getTime() + 3_600_000),
            usedAt,
        },
    });
}

function mailbox() {
    const sent: Mail[] = [];
    return { sent, sendMail: vi.fn(async (mail: Mail) => (sent.push(mail), "sent" as const)) };
}

const log = { error: vi.fn() };
const mine = <T extends { email: string }>(rows: T[]) =>
    rows.filter((row) => row.email.endsWith(DOMAIN));

describe("findMissedMail", () => {
    it("finds a login that never confirmed its address, with only links from before mail worked", async () => {
        const user = await login("unconfirmed");
        await confirmationLink(user.id, at("2026-10-02T09:00:00Z"));

        expect(mine((await findMissedMail({ before: BEFORE })).confirmations)).toEqual([
            {
                userId: user.id,
                email: user.email,
                locale: "en",
                requestedAt: at("2026-10-02T09:00:00Z"),
            },
        ]);
    });

    it("skips a login that confirmed, or that got a link once mail worked", async () => {
        const confirmed = await login("confirmed", {
            emailConfirmedAt: at("2026-10-02T10:00:00Z"),
        });
        await confirmationLink(
            confirmed.id,
            at("2026-10-02T09:00:00Z"),
            at("2026-10-02T10:00:00Z"),
        );
        const later = await login("later");
        await confirmationLink(later.id, at("2026-10-02T09:00:00Z"));
        await confirmationLink(later.id, at("2026-10-05T08:00:00Z"));

        expect(mine((await findMissedMail({ before: BEFORE })).confirmations)).toEqual([]);
    });

    it("finds a reset that was asked for and never completed", async () => {
        const user = await login("forgot");
        await resetLink(user.id, at("2026-10-01T08:00:00Z"));
        await resetLink(user.id, at("2026-10-03T20:00:00Z"));

        expect(mine((await findMissedMail({ before: BEFORE })).resets)).toEqual([
            {
                userId: user.id,
                email: user.email,
                locale: "en",
                requestedAt: at("2026-10-03T20:00:00Z"),
            },
        ]);
    });

    it("skips a reset that was completed, overtaken by a password change, or asked again once mail worked", async () => {
        const used = await login("used");
        await resetLink(used.id, at("2026-10-03T20:00:00Z"), at("2026-10-03T20:10:00Z"));
        const changed = await login("changed", { passwordChangedAt: at("2026-10-04T09:00:00Z") });
        await resetLink(changed.id, at("2026-10-03T20:00:00Z"));
        const again = await login("again");
        await resetLink(again.id, at("2026-10-03T20:00:00Z"));
        await resetLink(again.id, at("2026-10-05T09:00:00Z"));

        expect(mine((await findMissedMail({ before: BEFORE })).resets)).toEqual([]);
    });

    it("skips a login whose links vanish between the two reads", async () => {
        // Prisma loads each relation in its own query, so a login deleted in
        // between comes back matched but with no links, as an account deletion
        // running at the same moment would leave it.
        const spy = vi.spyOn(prisma.user, "findMany").mockResolvedValue([
            {
                id: "gone",
                email: `gone${DOMAIN}`,
                passwordChangedAt: null,
                emailConfirmations: [],
                passwordResetTokens: [],
            },
        ] as never);
        try {
            expect(await findMissedMail({ before: BEFORE })).toEqual({
                confirmations: [],
                resets: [],
            });
        } finally {
            spy.mockRestore();
        }
    });
});

describe("sendMissedMail", () => {
    it("sends each person a fresh link that works, saying when they asked and why it is late", async () => {
        const unconfirmed = await login("unconfirmed");
        await confirmationLink(unconfirmed.id, at("2026-10-02T09:00:00Z"));
        const forgot = await login("forgot");
        await resetLink(forgot.id, at("2026-10-03T20:00:00Z"));
        const { sent, sendMail } = mailbox();

        const result = await sendMissedMail({
            before: BEFORE,
            sendMail,
            log,
            appUrl: APP_URL,
            now: NOW,
        });

        expect(result).toMatchObject({
            confirmations: { sent: 1, failed: 0 },
            resets: { sent: 1, failed: 0 },
        });
        const confirmation = sent.find((mail) => mail.to === unconfirmed.email)!;
        const reset = sent.find((mail) => mail.to === forgot.email)!;
        expect(confirmation.subject).toBe("Confirm your email for AnalyticsTrend");
        expect(confirmation.text).toContain("October 2, 2026");
        expect(confirmation.text).toMatch(/the email never reached you/);
        expect(reset.subject).toBe("Reset your AnalyticsTrend password");
        expect(reset.text).toContain("October 3, 2026");
        expect(reset.text).toMatch(/the email never reached you/);

        const confirmToken = /confirm-email\/([A-Za-z0-9_-]+)/.exec(confirmation.text)![1]!;
        expect(await confirmEmail(confirmToken, NOW)).toBe(true);
        const resetToken = /token=([A-Za-z0-9_-]+)/.exec(reset.text)![1]!;
        // A day to act on it rather than the usual hour: it reaches someone who
        // asked days ago and may not be at their inbox when it lands.
        expect(
            await resetPassword(
                resetToken,
                "a-brand-new-password",
                new Date(NOW.getTime() + 23 * 3_600_000),
            ),
        ).toEqual({
            ok: true,
        });
    });

    it("sends nothing the second time it runs", async () => {
        const unconfirmed = await login("unconfirmed");
        await confirmationLink(unconfirmed.id, at("2026-10-02T09:00:00Z"));
        const forgot = await login("forgot");
        await resetLink(forgot.id, at("2026-10-03T20:00:00Z"));

        await sendMissedMail({
            before: BEFORE,
            sendMail: mailbox().sendMail,
            log,
            appUrl: APP_URL,
            now: NOW,
        });
        const second = mailbox();
        await sendMissedMail({
            before: BEFORE,
            sendMail: second.sendMail,
            log,
            appUrl: APP_URL,
            now: NOW,
        });

        expect(second.sent.filter((mail) => mail.to.endsWith(DOMAIN))).toEqual([]);
    });

    it("carries nothing the person typed, only the date they asked", async () => {
        const forgot = await login("forgot");
        await resetLink(forgot.id, at("2026-10-03T20:00:00Z"));
        const { sent, sendMail } = mailbox();

        await sendMissedMail({ before: BEFORE, sendMail, log, appUrl: APP_URL, now: NOW });

        expect(sent.find((mail) => mail.to === forgot.email)!.text).not.toContain(forgot.email);
    });

    it("keeps going when a login disappears between being found and being mailed", async () => {
        const first = await login("first");
        const second = await login("second");
        await confirmationLink(first.id, at("2026-10-02T09:00:00Z"));
        await confirmationLink(second.id, at("2026-10-02T09:00:00Z"));
        const sent: Mail[] = [];
        // The first send deletes the other login, as an account deletion running
        // at the same moment would.
        const sendMail = vi.fn(async (mail: Mail) => {
            if (sent.length === 0) {
                const other = mail.to === first.email ? second : first;
                await prisma.user.delete({ where: { id: other.id } });
            }
            sent.push(mail);
            return "sent" as const;
        });

        const result = await sendMissedMail({
            before: BEFORE,
            sendMail,
            log,
            appUrl: APP_URL,
            now: NOW,
        });

        expect(sent.filter((mail) => mail.to.endsWith(DOMAIN))).toHaveLength(1);
        expect(result.confirmations.sent).toBeGreaterThanOrEqual(1);
    });

    it("counts a send the provider refuses as failed, and leaves that person to be retried", async () => {
        const forgot = await login("forgot");
        await resetLink(forgot.id, at("2026-10-03T20:00:00Z"));
        const refusing = vi.fn(async () => {
            throw new Error("550 mailbox unavailable");
        });

        const result = await sendMissedMail({
            before: BEFORE,
            sendMail: refusing,
            log,
            appUrl: APP_URL,
            now: NOW,
        });

        expect(result.resets.failed).toBeGreaterThanOrEqual(1);
        expect(
            mine((await findMissedMail({ before: BEFORE })).resets).map((row) => row.email),
        ).toEqual([forgot.email]);
    });
});
