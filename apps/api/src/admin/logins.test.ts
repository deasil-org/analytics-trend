import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { prisma } from "../db.ts";
import { latestState, listLogins, loginDetail } from "./logins.ts";

// Operators see every login and the state of its emails. The list spans the whole database, so each test looks only at
// its own addresses.

// Seeded links and records are dated on or after 5 October 2026. The
// catch-up command's test runs in parallel and mails every login whose links
// all predate that day, so earlier dates would let each file change the
// other's logins.
const DOMAIN = "@logins.test";
const PAGING = "@logins-paging.test";
const at = (iso: string) => new Date(iso);

async function clean() {
    await prisma.emailLog.deleteMany({ where: { to: { endsWith: DOMAIN } } });
    await prisma.user.deleteMany({ where: { email: { endsWith: DOMAIN } } });
    await prisma.user.deleteMany({ where: { email: { endsWith: PAGING } } });
    await prisma.account.deleteMany({ where: { name: { startsWith: "vitest-logins" } } });
}

beforeEach(clean);
afterAll(async () => {
    await clean();
    await prisma.$disconnect();
});

const mine = <T extends { email: string }>(rows: T[]) =>
    rows.filter((row) => row.email.endsWith(DOMAIN));

function login(
    name: string,
    data: {
        createdAt?: Date;
        emailConfirmedAt?: Date;
        passwordChangedAt?: Date;
        isOperator?: boolean;
    } = {},
) {
    return prisma.user.create({ data: { email: `${name}${DOMAIN}`, passwordHash: "x", ...data } });
}

let hashes = 0;
const hash = () => `logins-test-${++hashes}-${Math.random()}`;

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

function record(
    user: { id: string; email: string },
    kind: string,
    outcome: string,
    createdAt: Date,
    operatorId?: string,
) {
    return prisma.emailLog.create({
        data: { to: user.email, userId: user.id, kind, outcome, createdAt, operatorId },
    });
}

// alone: no account, never confirmed, its only link made before recording began.
// member: an admin of an account, confirmed, its confirmation recorded as sent.
async function seed() {
    const alone = await login("alone", { createdAt: at("2026-10-05T09:00:00Z") });
    await confirmationLink(alone.id, at("2026-10-05T09:00:00Z"));

    const account = await prisma.account.create({ data: { name: "vitest-logins-acme" } });
    const member = await login("member", {
        createdAt: at("2026-10-05T10:00:00Z"),
        emailConfirmedAt: at("2026-10-05T11:00:00Z"),
    });
    await prisma.membership.create({
        data: { userId: member.id, accountId: account.id, role: "admin" },
    });
    await confirmationLink(member.id, at("2026-10-05T10:00:00Z"));
    await record(member, "confirmation", "sent", at("2026-10-05T10:00:01Z"));
    return { alone, member };
}

describe("latestState", () => {
    it("reads an outcome it does not know as not recorded", () => {
        expect(
            latestState(null, {
                outcome: "bounced-by-a-newer-version",
                createdAt: at("2026-10-01T10:00:01Z"),
                error: null,
            }),
        ).toEqual({ status: "not-recorded", at: "2026-10-01T10:00:01.000Z", error: null });
    });

    it("is the latest record when it is newer than the latest link", () => {
        expect(
            latestState(at("2026-10-01T10:00:00Z"), {
                outcome: "sent",
                createdAt: at("2026-10-01T10:00:01Z"),
                error: null,
            }),
        ).toEqual({
            status: "sent",
            at: "2026-10-01T10:00:01.000Z",
            error: null,
        });
    });

    it("is not recorded when a link is newer than every record", () => {
        expect(
            latestState(at("2026-10-02T10:00:00Z"), {
                outcome: "sent",
                createdAt: at("2026-10-01T10:00:01Z"),
                error: null,
            }),
        ).toEqual({
            status: "not-recorded",
            at: "2026-10-02T10:00:00.000Z",
            error: null,
        });
        expect(latestState(at("2026-10-02T10:00:00Z"), null)?.status).toBe("not-recorded");
    });

    it("is nothing when there was never a link or a record", () => {
        expect(latestState(null, null)).toBeNull();
    });
});

describe("listLogins", () => {
    it("lists a login with no account, newest first, with its accounts and email states", async () => {
        await seed();
        const rows = mine((await listLogins({})).logins);
        expect(rows.map((row) => row.email)).toEqual([`member${DOMAIN}`, `alone${DOMAIN}`]);
        expect(rows[1]).toMatchObject({
            accounts: [],
            emailConfirmedAt: null,
            confirmation: { status: "not-recorded" },
            reset: null,
            waiting: true,
        });
        expect(rows[0]).toMatchObject({
            accounts: [{ name: "vitest-logins-acme", role: "admin" }],
            emailConfirmedAt: "2026-10-05T11:00:00.000Z",
            confirmation: { status: "sent" },
            waiting: false,
        });
    });

    it("filters to the logins waiting on an email", async () => {
        await seed();
        // done: confirmed, and its reset was used, so nothing is outstanding.
        const done = await login("done", { emailConfirmedAt: at("2026-10-01T00:00:00Z") });
        await resetLink(done.id, at("2026-10-05T20:00:00Z"), at("2026-10-05T20:05:00Z"));
        // forgot: confirmed, asked for a reset that failed to send.
        const forgot = await login("forgot", { emailConfirmedAt: at("2026-10-01T00:00:00Z") });
        await resetLink(forgot.id, at("2026-10-05T21:00:00Z"));
        await record(forgot, "reset", "failed", at("2026-10-05T21:00:01Z"));

        const rows = mine((await listLogins({ waiting: true })).logins);
        expect(rows.map((row) => row.email).sort()).toEqual([`alone${DOMAIN}`, `forgot${DOMAIN}`]);
        expect(rows.find((row) => row.email === `forgot${DOMAIN}`)!.reset).toMatchObject({
            status: "failed",
        });
    });

    it("searches by part of the address, ignoring case, taking % literally", async () => {
        await seed();
        expect(
            (await listLogins({ search: "ALONE@logins" })).logins.map((row) => row.email),
        ).toEqual([`alone${DOMAIN}`]);
        expect(mine((await listLogins({ search: "%" })).logins)).toEqual([]);
    });

    it("pages by 100", async () => {
        await prisma.user.createMany({
            data: Array.from({ length: 101 }, (_, index) => ({
                email: `pg-${String(index).padStart(3, "0")}${PAGING}`,
                passwordHash: "x",
                createdAt: new Date(Date.UTC(2026, 9, 1, 0, index)),
            })),
        });
        const first = await listLogins({ search: PAGING });
        const second = await listLogins({ search: PAGING, page: 2 });
        expect(first.logins).toHaveLength(100);
        expect(first.hasMore).toBe(true);
        expect(first.logins[0]!.email).toBe(`pg-100${PAGING}`);
        expect(second.logins.map((row) => row.email)).toEqual([`pg-000${PAGING}`]);
        expect(second.hasMore).toBe(false);
    });
});

describe("loginDetail", () => {
    it("returns the history newest first, naming the operator who sent by hand", async () => {
        const { alone } = await seed();
        const operator = await login("op", { isOperator: true });
        await record(alone, "confirmation", "logged", at("2026-10-05T12:00:00Z"));
        await record(alone, "confirmation", "sent", at("2026-10-05T13:00:00Z"), operator.id);

        const detail = await loginDetail(alone.id);
        expect(detail!.login).toMatchObject({
            email: `alone${DOMAIN}`,
            confirmation: { status: "sent" },
        });
        expect(detail!.history.map((row) => [row.outcome, row.operatorEmail])).toEqual([
            ["sent", `op${DOMAIN}`],
            ["logged", null],
        ]);
    });

    it("shows a suppressed email as suppressed, not as sent or logged", async () => {
        const { alone } = await seed();
        await record(alone, "confirmation", "suppressed", at("2026-10-05T12:00:00Z"));

        const detail = await loginDetail(alone.id);
        expect(detail!.login.confirmation).toMatchObject({ status: "suppressed" });
        expect(detail!.history[0]!.outcome).toBe("suppressed");
    });

    it("is null for an unknown id", async () => {
        expect(await loginDetail("no-such-login")).toBeNull();
    });
});
