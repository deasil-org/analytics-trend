import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { prisma } from "../db.ts";
import {
    acceptInvitation,
    createInvitation,
    hashInvitationToken,
    INVITATION_TTL_MS,
    MAX_EMAILS_PER_ACCOUNT_PER_DAY,
    MAX_EMAILS_PER_ADDRESS_PER_DAY,
    MAX_INVITATION_EMAILS_PER_DAY,
    mayEmailInvitation,
    openInvitations,
    readInvitation,
    renewInvitation,
    revokeInvitation,
    signUpWithInvitation,
} from "./invitations.ts";
import { everyProjectFor } from "../test-utils/member-projects.ts";

const NOW = new Date("2026-09-27T12:00:00.000Z");
// A plug-in's allowance of members, as analyticstrend.com's trial sets it.
const LIMIT = 5;

async function clean() {
    await prisma.user.deleteMany({ where: { email: { endsWith: "@invite.test" } } });
    await prisma.account.deleteMany({ where: { name: "vitest-invite" } });
}

beforeEach(clean);
afterAll(async () => {
    await clean();
    await prisma.$disconnect();
});

async function seed() {
    const account = await prisma.account.create({ data: { name: "vitest-invite" } });
    const admin = await prisma.user.create({
        data: {
            email: "admin@invite.test",
            passwordHash: "hash",
            memberships: { create: { accountId: account.id, role: "admin" } },
        },
    });
    // A project for Read and Write invitations to give.
    await prisma.project.create({
        data: {
            name: "site",
            kind: "web",
            writeKey: `wk_invite_${account.id}`,
            accountId: account.id,
        },
    });
    return { accountId: account.id, invitedBy: { id: admin.id, email: admin.email } };
}

async function invite(email = "bob@invite.test", role: "read" | "write" | "admin" = "write") {
    const { accountId, invitedBy } = await seed();
    const result = await createInvitation({
        allowance: LIMIT,
        accountId,
        email,
        role,
        projects: await everyProjectFor(accountId, role),
        invitedBy,
        now: NOW,
    });
    if (!result.ok) throw new Error(`could not invite: ${result.reason}`);
    return { accountId, invitedBy, ...result };
}

async function bob() {
    return prisma.user.create({ data: { email: "bob@invite.test", passwordHash: "hash" } });
}

describe("createInvitation", () => {
    it("stores only the token's hash, the lowercased address, and a 7-day expiry", async () => {
        const { token, invitation } = await invite(" Bob@Invite.TEST ");
        const row = await prisma.invitation.findUniqueOrThrow({ where: { id: invitation.id } });

        expect(row.email).toBe("bob@invite.test");
        expect(row.tokenHash).toBe(hashInvitationToken(token));
        expect(row.tokenHash).not.toContain(token);
        expect(row.expiresAt.getTime() - NOW.getTime()).toBe(INVITATION_TTL_MS);
        expect(Buffer.from(token, "base64url")).toHaveLength(32);
    });

    it("refuses an address that is already a member", async () => {
        const { accountId, invitedBy } = await seed();
        expect(
            await createInvitation({
                allowance: LIMIT,
                accountId,
                email: "ADMIN@invite.test",
                role: "read",
                projects: await everyProjectFor(accountId, "read"),
                invitedBy,
                now: NOW,
            }),
        ).toEqual({ ok: false, reason: "member" });
    });

    it("replaces an address's open invitation instead of adding a second", async () => {
        const { accountId, invitedBy, token: first } = await invite();
        await createInvitation({
            allowance: LIMIT,
            accountId,
            email: "bob@invite.test",
            role: "read",
            projects: await everyProjectFor(accountId, "read"),
            invitedBy,
            now: NOW,
        });

        expect((await openInvitations(accountId, NOW)).map((open) => open.role)).toEqual(["read"]);
        expect((await readInvitation(first, NOW))?.open).toBe(false);
    });
});

describe("an allowance of places", () => {
    async function fill(accountId: string, invitedBy: { id: string; email: string }) {
        for (let n = 1; n < LIMIT; n++) {
            const result = await createInvitation({
                allowance: LIMIT,
                accountId,
                email: `p${n}@invite.test`,
                role: "read",
                projects: await everyProjectFor(accountId, "read"),
                invitedBy,
                now: NOW,
            });
            expect(result.ok).toBe(true);
        }
    }

    it("holds no limit with no allowance", async () => {
        const { accountId, invitedBy } = await seed();
        await fill(accountId, invitedBy);

        for (const n of [5, 6, 7]) {
            expect(
                (
                    await createInvitation({
                        accountId,
                        email: `p${n}@invite.test`,
                        role: "read",
                        projects: await everyProjectFor(accountId, "read"),
                        invitedBy,
                        now: NOW,
                    })
                ).ok,
            ).toBe(true);
        }
    });

    it("lets an account of one invite four people, then refuses a fifth", async () => {
        const { accountId, invitedBy } = await seed();
        await fill(accountId, invitedBy);

        expect(
            await createInvitation({
                allowance: LIMIT,
                accountId,
                email: "p5@invite.test",
                role: "read",
                projects: await everyProjectFor(accountId, "read"),
                invitedBy,
                now: NOW,
            }),
        ).toEqual({ ok: false, reason: "seats", limit: LIMIT });
    });

    it("counts members as well as open invitations", async () => {
        const { accountId, invitedBy } = await seed();
        await prisma.user.create({
            data: {
                email: "member@invite.test",
                passwordHash: "hash",
                memberships: { create: { accountId, role: "read" } },
            },
        });
        for (const n of [1, 2, 3]) {
            expect(
                (
                    await createInvitation({
                        allowance: LIMIT,
                        accountId,
                        email: `p${n}@invite.test`,
                        role: "read",
                        projects: await everyProjectFor(accountId, "read"),
                        invitedBy,
                        now: NOW,
                    })
                ).ok,
            ).toBe(true);
        }

        expect(
            await createInvitation({
                allowance: LIMIT,
                accountId,
                email: "p4@invite.test",
                role: "read",
                projects: await everyProjectFor(accountId, "read"),
                invitedBy,
                now: NOW,
            }),
        ).toEqual({ ok: false, reason: "seats", limit: LIMIT });
    });

    it("re-invites an address that already holds a place, even when the account is full", async () => {
        const { accountId, invitedBy } = await seed();
        await fill(accountId, invitedBy);

        const reinvite = await createInvitation({
            allowance: LIMIT,
            accountId,
            email: "p2@invite.test",
            role: "write",
            projects: await everyProjectFor(accountId, "write"),
            invitedBy,
            now: NOW,
        });

        expect(reinvite.ok).toBe(true);
    });

    it("frees a place when an invitation is revoked", async () => {
        const { accountId, invitedBy } = await seed();
        await fill(accountId, invitedBy);
        const [first] = await openInvitations(accountId, NOW);

        await revokeInvitation(accountId, first!.id, NOW);

        expect(
            (
                await createInvitation({
                    allowance: LIMIT,
                    accountId,
                    email: "p5@invite.test",
                    role: "read",
                    projects: await everyProjectFor(accountId, "read"),
                    invitedBy,
                    now: NOW,
                })
            ).ok,
        ).toBe(true);
    });
});

describe("renew and revoke", () => {
    it("renewing closes the old link and issues a fresh 7 days", async () => {
        const { accountId, token, invitation } = await invite();
        const later = new Date(NOW.getTime() + 6 * 86_400_000);

        const renewed = await renewInvitation(accountId, invitation.id, later, LIMIT);

        if (!renewed.ok) throw new Error(`not renewed: ${renewed.reason}`);
        expect((await readInvitation(token, later))?.open).toBe(false);
        expect((await readInvitation(renewed.token, later))?.open).toBe(true);
        expect(new Date(renewed.invitation.expiresAt).getTime()).toBe(
            later.getTime() + INVITATION_TTL_MS,
        );
    });

    // An expired invitation has given its place up, so renewing it takes a new
    // place, and a full account has none to give (review finding I1).
    it("will not renew an expired invitation into a full account", async () => {
        const { accountId, invitedBy } = await seed();
        const first = await createInvitation({
            allowance: LIMIT,
            accountId,
            email: "old@invite.test",
            role: "read",
            projects: await everyProjectFor(accountId, "read"),
            invitedBy,
            now: NOW,
        });
        if (!first.ok) throw new Error("setup");
        const later = new Date(NOW.getTime() + INVITATION_TTL_MS + 86_400_000);
        for (let n = 1; n < LIMIT; n++) {
            expect(
                (
                    await createInvitation({
                        allowance: LIMIT,
                        accountId,
                        email: `new${n}@invite.test`,
                        role: "read",
                        projects: await everyProjectFor(accountId, "read"),
                        invitedBy,
                        now: later,
                    })
                ).ok,
            ).toBe(true);
        }

        expect(await renewInvitation(accountId, first.invitation.id, later, LIMIT)).toEqual({
            ok: false,
            reason: "seats",
            limit: LIMIT,
        });
    });

    it("renews an open invitation in a full account, since it already holds its place", async () => {
        const { accountId, invitedBy } = await seed();
        for (let n = 1; n < LIMIT; n++) {
            expect(
                (
                    await createInvitation({
                        allowance: LIMIT,
                        accountId,
                        email: `p${n}@invite.test`,
                        role: "read",
                        projects: await everyProjectFor(accountId, "read"),
                        invitedBy,
                        now: NOW,
                    })
                ).ok,
            ).toBe(true);
        }
        const [open] = await openInvitations(accountId, NOW);

        expect((await renewInvitation(accountId, open!.id, NOW, LIMIT)).ok).toBe(true);
    });

    it("answers missing for an invitation that is not there", async () => {
        const { accountId } = await seed();
        expect(await renewInvitation(accountId, "nope", NOW)).toEqual({
            ok: false,
            reason: "missing",
        });
    });

    it("revoking closes the link", async () => {
        const { accountId, token, invitation } = await invite();
        expect(await revokeInvitation(accountId, invitation.id, NOW)).toBe(true);
        expect((await readInvitation(token, NOW))?.open).toBe(false);
        expect(await revokeInvitation(accountId, invitation.id, NOW)).toBe(false);
    });
});

describe("readInvitation", () => {
    it("describes an open invitation and whether the address has a login", async () => {
        const { token } = await invite();
        expect(await readInvitation(token, NOW)).toEqual({
            accountName: "vitest-invite",
            email: "bob@invite.test",
            role: "write",
            invitedByEmail: "admin@invite.test",
            open: true,
            hasLogin: false,
            projectGone: false,
        });
    });

    it("calls an expired invitation closed", async () => {
        const { token } = await invite();
        expect(
            (await readInvitation(token, new Date(NOW.getTime() + INVITATION_TTL_MS + 1)))?.open,
        ).toBe(false);
    });

    it("finds nothing once the account is gone", async () => {
        const { token, accountId } = await invite();
        await prisma.account.delete({ where: { id: accountId } });
        expect(await readInvitation(token, NOW)).toBeNull();
    });
});

describe("acceptInvitation", () => {
    it("adds the invited login with the invited role", async () => {
        const { token, accountId } = await invite();
        const user = await bob();

        expect(await acceptInvitation(token, user.id, NOW)).toEqual({ ok: true, accountId });
        expect(
            await prisma.membership.findUnique({
                where: { userId_accountId: { userId: user.id, accountId } },
            }),
        ).toMatchObject({ role: "write" });
    });

    it("refuses a different login, naming the invited address", async () => {
        const { token } = await invite();
        const other = await prisma.user.create({
            data: { email: "eve@invite.test", passwordHash: "hash" },
        });
        expect(await acceptInvitation(token, other.id, NOW)).toEqual({
            ok: false,
            reason: "wrong-email",
            email: "bob@invite.test",
        });
    });

    it("refuses a closed invitation", async () => {
        const { token, accountId, invitation } = await invite();
        const user = await bob();
        await revokeInvitation(accountId, invitation.id, NOW);
        expect(await acceptInvitation(token, user.id, NOW)).toEqual({
            ok: false,
            reason: "closed",
        });
    });

    it("creates one membership when the link is clicked twice at once", async () => {
        const { token, accountId } = await invite();
        const user = await bob();

        const results = await Promise.all([
            acceptInvitation(token, user.id, NOW),
            acceptInvitation(token, user.id, NOW),
        ]);

        expect(results.some((result) => result.ok)).toBe(true);
        expect(await prisma.membership.count({ where: { userId: user.id, accountId } })).toBe(1);
    });

    // The inviter sees the link too, so opening it proves nothing about who
    // reads mail at the address. The login starts unconfirmed.
    // An invited login starts in the language of the invitation page it opened,
    // which is the inviter's.
    it("starts the login in the invitation page's language, English for anything else", async () => {
        const { token } = await invite();
        await signUpWithInvitation(token, "a-long-enough-password", NOW, "pt");
        expect(
            (await prisma.user.findUniqueOrThrow({ where: { email: "bob@invite.test" } })).locale,
        ).toBe("pt");
    });

    it("creates the login unconfirmed, since the inviter could have opened the link", async () => {
        const { token } = await invite();

        await signUpWithInvitation(token, "a-long-enough-password", NOW);

        const user = await prisma.user.findUniqueOrThrow({ where: { email: "bob@invite.test" } });
        expect(user.emailConfirmedAt).toBeNull();
    });

    it("keeps an existing member's role", async () => {
        const { token, accountId } = await invite("bob@invite.test", "admin");
        const user = await bob();
        await prisma.membership.create({ data: { userId: user.id, accountId, role: "read" } });

        expect(await acceptInvitation(token, user.id, NOW)).toEqual({ ok: true, accountId });
        const membership = await prisma.membership.findUniqueOrThrow({
            where: { userId_accountId: { userId: user.id, accountId } },
        });
        expect(membership.role).toBe("read");
    });
});

describe("signUpWithInvitation", () => {
    it("creates the login and the membership with no invite code", async () => {
        const { token, accountId } = await invite();

        const result = await signUpWithInvitation(token, "a-long-enough-password", NOW);

        expect(result).toMatchObject({ ok: true, accountId });
        const user = await prisma.user.findUniqueOrThrow({ where: { email: "bob@invite.test" } });
        expect(await prisma.membership.count({ where: { userId: user.id, accountId } })).toBe(1);
    });

    it("refuses a short password, an address with a login, and a closed link", async () => {
        const { token, accountId, invitation } = await invite();
        expect(await signUpWithInvitation(token, "short", NOW)).toEqual({
            ok: false,
            reason: "weak",
        });

        await bob();
        expect(await signUpWithInvitation(token, "a-long-enough-password", NOW)).toEqual({
            ok: false,
            reason: "has-login",
        });

        await revokeInvitation(accountId, invitation.id, NOW);
        expect(await signUpWithInvitation(token, "a-long-enough-password", NOW)).toEqual({
            ok: false,
            reason: "closed",
        });
    });
});

describe("mayEmailInvitation", () => {
    // Rows written as the routes write them: one per created or renewed link.
    async function sent(accountId: string, emails: string[], createdAt: Date, emailed = true) {
        await prisma.invitation.createMany({
            data: emails.map((email, i) => ({
                accountId,
                email,
                role: "read",
                tokenHash: `vitest-${accountId}-${createdAt.getTime()}-${i}-${emailed}`,
                invitedByEmail: "admin@invite.test",
                expiresAt: new Date(createdAt.getTime() + INVITATION_TTL_MS),
                createdAt,
                emailedAt: emailed ? createdAt : null,
            })),
        });
    }
    const HOUR_AGO = new Date(NOW.getTime() - 3_600_000);

    it("allows up to the per-address limit in a day, then refuses", async () => {
        const { accountId } = await seed();
        await sent(
            accountId,
            Array(MAX_EMAILS_PER_ADDRESS_PER_DAY).fill("bob@invite.test"),
            HOUR_AGO,
        );
        expect(await mayEmailInvitation(accountId, "bob@invite.test", NOW)).toBe(true);

        await sent(accountId, ["bob@invite.test"], NOW);
        expect(await mayEmailInvitation(accountId, "bob@invite.test", NOW)).toBe(false);
        expect(await mayEmailInvitation(accountId, "carol@invite.test", NOW)).toBe(true);
    });

    it("refuses once an account has sent its day's limit, to any address", async () => {
        const { accountId } = await seed();
        const many = Array.from(
            { length: MAX_EMAILS_PER_ACCOUNT_PER_DAY + 1 },
            (_, i) => `p${i}@invite.test`,
        );
        await sent(accountId, many, HOUR_AGO);

        expect(await mayEmailInvitation(accountId, "p0@invite.test", NOW)).toBe(false);
    });

    it("refuses once the whole service has sent its day's limit, from any account", async () => {
        const { accountId } = await seed();
        const other = await prisma.account.create({ data: { name: "vitest-invite" } });
        const half = Math.ceil(MAX_INVITATION_EMAILS_PER_DAY / 2);
        await sent(
            accountId,
            Array.from({ length: half }, (_, i) => `a${i}@invite.test`),
            HOUR_AGO,
        );
        await sent(
            other.id,
            Array.from({ length: half + 1 }, (_, i) => `b${i}@invite.test`),
            HOUR_AGO,
        );

        expect(await mayEmailInvitation(accountId, "new@invite.test", NOW)).toBe(false);
    });

    // Links made without an email, such as a re-invite past the per-address
    // cap, cost the service nothing to send. Counting them would let one login
    // use up every other account's invitations for the day (review I3).
    it("counts only links that were emailed towards the service-wide cap", async () => {
        const { accountId } = await seed();
        const other = await prisma.account.create({ data: { name: "vitest-invite" } });
        await sent(
            other.id,
            Array.from({ length: MAX_INVITATION_EMAILS_PER_DAY + 50 }, () => "same@invite.test"),
            HOUR_AGO,
            false,
        );

        expect(await mayEmailInvitation(accountId, "new@invite.test", NOW)).toBe(true);
    });

    it("forgets links older than a day", async () => {
        const { accountId } = await seed();
        const twoDaysAgo = new Date(NOW.getTime() - 2 * 86_400_000);
        await sent(accountId, Array(10).fill("bob@invite.test"), twoDaysAgo);

        expect(await mayEmailInvitation(accountId, "bob@invite.test", NOW)).toBe(true);
    });
});
