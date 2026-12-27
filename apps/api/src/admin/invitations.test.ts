import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import { createInvitation } from "../accounts/invitations.ts";
import { prisma } from "../db.ts";
import { recordingSender } from "../mail/record.ts";
import type { Mail } from "../mail/send.ts";
import { allOpenInvitations, resendInvitation } from "./invitations.ts";
import { everyProjectFor } from "../test-utils/member-projects.ts";

// Every open invitation, and a way to send one again past the daily caps.

const DOMAIN = "@admin-invites.test";
// Not "vitest-admin…": routes.test.ts deletes every account with that prefix
// before each of its tests, and the two files run in parallel.
const ACCOUNT = "vitest-opinvites";
const APP_URL = "https://app.example";
const log = { error: vi.fn() };

async function clean() {
    await prisma.emailLog.deleteMany({ where: { to: { endsWith: DOMAIN } } });
    await prisma.account.deleteMany({ where: { name: { startsWith: ACCOUNT } } });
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

async function seed() {
    const account = await prisma.account.create({ data: { name: `${ACCOUNT}-acme` } });
    const admin = await prisma.user.create({
        data: { email: `admin${DOMAIN}`, passwordHash: "x" },
    });
    await prisma.membership.create({
        data: { userId: admin.id, accountId: account.id, role: "admin" },
    });
    // A project for Read and Write invitations to give.
    await prisma.project.create({
        data: {
            name: "site",
            kind: "web",
            writeKey: `wk_admin_invites_${account.id}`,
            accountId: account.id,
        },
    });

    const op = await prisma.user.create({
        data: { email: `op${DOMAIN}`, passwordHash: "x", isOperator: true },
    });
    const invite = async (email: string) => {
        const result = await createInvitation({
            accountId: account.id,
            email,
            role: "write",
            projects: await everyProjectFor(account.id, "write"),
            invitedBy: { id: admin.id, email: admin.email },
        });
        if (!result.ok) throw new Error(result.reason);
        return result.invitation;
    };
    return { account, admin, op, invite };
}

const mine = <T extends { email: string }>(rows: T[]) =>
    rows.filter((row) => row.email.endsWith(DOMAIN));

describe("allOpenInvitations", () => {
    it("lists open invitations with their account, and leaves out closed ones", async () => {
        const { account, invite } = await seed();
        const open = await invite(`bob${DOMAIN}`);
        const revoked = await invite(`gone${DOMAIN}`);
        await prisma.invitation.update({
            where: { id: revoked.id },
            data: { revokedAt: new Date() },
        });
        const expired = await invite(`late${DOMAIN}`);
        await prisma.invitation.update({
            where: { id: expired.id },
            data: { expiresAt: new Date(Date.now() - 1000) },
        });

        const rows = mine(await allOpenInvitations());
        expect(rows).toHaveLength(1);
        expect(rows[0]).toMatchObject({
            id: open.id,
            accountId: account.id,
            accountName: `${ACCOUNT}-acme`,
            email: `bob${DOMAIN}`,
            role: "write",
            invitedByEmail: `admin${DOMAIN}`,
            emailState: { status: "not-recorded" },
        });
    });

    it("shows the latest email sent for the invitation", async () => {
        const { invite } = await seed();
        const open = await invite(`bob${DOMAIN}`);
        await prisma.emailLog.create({
            data: {
                to: `bob${DOMAIN}`,
                kind: "invitation",
                outcome: "failed",
                error: "550 no",
                createdAt: new Date(Date.now() + 1000),
            },
        });
        const [row] = mine(await allOpenInvitations());
        expect(row).toMatchObject({
            id: open.id,
            emailState: { status: "failed", error: "550 no" },
        });
    });
});

describe("resendInvitation", () => {
    it("renews the link and emails it past the daily cap, recording the operator", async () => {
        const { account, op, invite } = await seed();
        const original = await invite(`bob${DOMAIN}`);
        // Three more links to the same address today: past the per-address cap.
        for (let index = 0; index < 3; index += 1) await invite(`bob${DOMAIN}`);
        const latest = await prisma.invitation.findFirstOrThrow({
            where: { accountId: account.id, email: `bob${DOMAIN}`, revokedAt: null },
        });

        const result = await resendInvitation({
            invitationId: latest.id,
            operatorId: op.id,
            sendMail,
            log,
            appUrl: APP_URL,
        });

        expect(result).toEqual({ ok: true, outcome: "sent", error: null, to: `bob${DOMAIN}` });
        expect(outbox[0]).toMatchObject({
            to: `bob${DOMAIN}`,
            kind: "invitation",
            operatorId: op.id,
        });
        expect(outbox[0]!.text).toContain(`${APP_URL}/invitations/`);
        expect(await prisma.invitation.findUnique({ where: { id: latest.id } })).toMatchObject({
            revokedAt: expect.any(Date),
        });
        const open = await prisma.invitation.findMany({
            where: { accountId: account.id, revokedAt: null, acceptedAt: null },
        });
        expect(open).toHaveLength(1);
        expect(open[0]!.emailedAt).not.toBeNull();
        expect(original.id).not.toBe(open[0]!.id);
    });

    it("reports a suppressed address as suppressed and does not stamp it as emailed", async () => {
        const { account, op, invite } = await seed();
        await invite(`bob${DOMAIN}`);
        const latest = await prisma.invitation.findFirstOrThrow({
            where: { accountId: account.id, email: `bob${DOMAIN}`, revokedAt: null },
        });

        const result = await resendInvitation({
            invitationId: latest.id,
            operatorId: op.id,
            sendMail: async () => "suppressed",
            log,
            appUrl: APP_URL,
        });

        expect(result).toEqual({
            ok: true,
            outcome: "suppressed",
            error: null,
            to: `bob${DOMAIN}`,
        });
        const open = await prisma.invitation.findFirstOrThrow({
            where: { accountId: account.id, revokedAt: null, acceptedAt: null },
        });
        expect(open.emailedAt).toBeNull();
    });

    it("answers 404 for an unknown or closed invitation", async () => {
        const { op, invite } = await seed();
        const closed = await invite(`bob${DOMAIN}`);
        await prisma.invitation.update({
            where: { id: closed.id },
            data: { revokedAt: new Date() },
        });
        for (const id of ["no-such-invitation", closed.id]) {
            expect(
                await resendInvitation({
                    invitationId: id,
                    operatorId: op.id,
                    sendMail,
                    log,
                    appUrl: APP_URL,
                }),
            ).toEqual({
                ok: false,
                status: 404,
                error: "No such invitation",
            });
        }
    });

    it("answers 409 for an expired invitation in a full account", async () => {
        const { account, op, invite } = await seed();
        const expired = await invite(`bob${DOMAIN}`);
        await prisma.invitation.update({
            where: { id: expired.id },
            data: { expiresAt: new Date(Date.now() - 1000) },
        });
        for (let index = 1; index < 5; index += 1) {
            const member = await prisma.user.create({
                data: { email: `member${index}${DOMAIN}`, passwordHash: "x" },
            });
            await prisma.membership.create({
                data: { userId: member.id, accountId: account.id, role: "read" },
            });
        }
        expect(
            await resendInvitation({
                allowance: async () => 5,
                invitationId: expired.id,
                operatorId: op.id,
                sendMail,
                log,
                appUrl: APP_URL,
            }),
        ).toEqual({
            ok: false,
            status: 409,
            error: "That account has no room for another member",
        });
    });
});
