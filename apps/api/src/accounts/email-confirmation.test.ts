import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { prisma } from "../db.ts";
import type { Mail } from "../mail/send.ts";
import {
    CONFIRMATION_TTL_MS,
    MAX_CONFIRMATION_LINKS_PER_DAY,
    confirmEmail,
    hashConfirmationToken,
    readConfirmation,
    sendConfirmation,
} from "./email-confirmation.ts";

const sent: Mail[] = [];
const sendMail = async (mail: Mail) => {
    sent.push(mail);
    return "sent" as const;
};
const log = { error: () => {} };

async function user(email: string) {
    return prisma.user.create({
        data: { email, passwordHash: "x" },
        select: { id: true, email: true },
    });
}

async function clean() {
    await prisma.user.deleteMany({ where: { email: { endsWith: "@confirm.test" } } });
}

beforeEach(async () => {
    sent.length = 0;
    await clean();
});
afterAll(async () => {
    await clean();
    await prisma.$disconnect();
});

const tokenIn = (text: string) => /confirm-email\/([A-Za-z0-9_-]{43})/.exec(text)![1]!;

describe("sendConfirmation", () => {
    it("emails a link whose token is stored only as a hash", async () => {
        const u = await user("a@confirm.test");

        expect(
            await sendConfirmation({
                userId: u.id,
                email: u.email,
                sendMail,
                log,
                appUrl: "https://x.test",
            }),
        ).toBe("sent");

        expect(sent[0]!.to).toBe("a@confirm.test");
        expect(sent[0]!.subject).toBe("Confirm your email for AnalyticsTrend");
        expect(sent[0]!.text).toContain("https://x.test/confirm-email/");
        const token = tokenIn(sent[0]!.text);
        const row = await prisma.emailConfirmation.findFirstOrThrow({ where: { userId: u.id } });
        expect(row.tokenHash).toBe(hashConfirmationToken(token));
        expect(row.tokenHash).not.toContain(token);
    });

    it("sends at most three links a day", async () => {
        const u = await user("b@confirm.test");
        for (let i = 0; i < MAX_CONFIRMATION_LINKS_PER_DAY; i++) {
            expect(await sendConfirmation({ userId: u.id, email: u.email, sendMail, log })).toBe(
                "sent",
            );
        }

        expect(await sendConfirmation({ userId: u.id, email: u.email, sendMail, log })).toBe(
            "limit",
        );
        expect(sent).toHaveLength(MAX_CONFIRMATION_LINKS_PER_DAY);
    });

    it("says when the provider failed", async () => {
        const u = await user("f@confirm.test");
        const failing = async () => {
            throw new Error("smtp down");
        };
        expect(
            await sendConfirmation({ userId: u.id, email: u.email, sendMail: failing, log }),
        ).toBe("failed");
    });
});

describe("confirmEmail", () => {
    it("confirms once, then refuses the spent link", async () => {
        const u = await user("c@confirm.test");
        await sendConfirmation({ userId: u.id, email: u.email, sendMail, log });
        const token = tokenIn(sent[0]!.text);

        expect(await readConfirmation(token)).toEqual({ email: "c@confirm.test" });
        expect(await confirmEmail(token)).toBe(true);
        expect(
            (await prisma.user.findUniqueOrThrow({ where: { id: u.id } })).emailConfirmedAt,
        ).not.toBeNull();
        expect(await readConfirmation(token)).toBeNull();
        expect(await confirmEmail(token)).toBe(false);
    });

    it("does not confirm on reading, which is all a mail scanner does", async () => {
        const u = await user("s@confirm.test");
        await sendConfirmation({ userId: u.id, email: u.email, sendMail, log });

        await readConfirmation(tokenIn(sent[0]!.text));

        expect(
            (await prisma.user.findUniqueOrThrow({ where: { id: u.id } })).emailConfirmedAt,
        ).toBeNull();
    });

    it("refuses an expired or unknown link", async () => {
        const u = await user("d@confirm.test");
        const then = new Date("2026-01-01T00:00:00Z");
        await sendConfirmation({ userId: u.id, email: u.email, sendMail, log, now: then });
        const token = tokenIn(sent[0]!.text);
        const later = new Date(then.getTime() + CONFIRMATION_TTL_MS + 1);

        expect(await readConfirmation(token, later)).toBeNull();
        expect(await confirmEmail(token, later)).toBe(false);
        expect(await confirmEmail("x".repeat(43))).toBe(false);
    });
});
