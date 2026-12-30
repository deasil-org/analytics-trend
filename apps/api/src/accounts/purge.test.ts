import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import { prisma } from "../db.ts";
import { deleteAccount, listAccounts, purgeProjectRollups } from "./purge.ts";

const ACCOUNT = "vitest-purge";
const EMAIL = "owner@purge.test";

// Deliberately ancient, and it must stay that way. runRollup groups events
// across every project for the last ROLLUP_RECOMPUTE_DAYS and upserts the
// counts back — so a seeded event inside that window lets rollup.test.ts
// recreate the very rows this file asserts were deleted. Any date outside the
// window is inert; a "tidier" recent one brings the flake straight back.
const LONG_AGO = new Date("2020-01-15T00:00:00.000Z");

async function cleanup() {
    const projects = await prisma.project.findMany({
        where: { account: { name: ACCOUNT } },
        select: { id: true },
    });
    const ids = projects.map((project) => project.id);

    await prisma.dailyEventCount.deleteMany({ where: { projectId: { in: ids } } });
    await prisma.dailyDimension.deleteMany({ where: { projectId: { in: ids } } });
    await prisma.userDay.deleteMany({ where: { projectId: { in: ids } } });
    await prisma.account.deleteMany({ where: { name: ACCOUNT } });
    // Logins no longer go with their account, so they are cleaned up by address.
    await prisma.user.deleteMany({ where: { email: { endsWith: "@purge.test" } } });
}

beforeEach(cleanup);
afterAll(async () => {
    await cleanup();
    await prisma.$disconnect();
});

async function seedAccount() {
    const account = await prisma.account.create({ data: { name: ACCOUNT } });
    await prisma.user.create({
        data: {
            email: EMAIL,
            passwordHash: "hash",
            memberships: { create: { accountId: account.id, role: "admin" } },
        },
    });
    const project = await prisma.project.create({
        data: {
            name: "Thing",
            kind: "web",
            writeKey: `wk_purge_${account.id}`,
            accountId: account.id,
        },
    });

    await prisma.event.create({
        data: {
            projectId: project.id,
            name: "page_view",
            anonymousId: "anon-1",
            ts: LONG_AGO,
            client: "web",
            clientVersion: "0.1.0",
        },
    });
    await prisma.dailyEventCount.create({
        data: {
            projectId: project.id,
            day: LONG_AGO,
            name: "page_view",
            count: 1,
        },
    });
    await prisma.userDay.create({
        data: {
            projectId: project.id,
            anonymousId: "anon-1",
            day: LONG_AGO,
            firstSeen: true,
        },
    });
    await prisma.dailyVisit.create({
        data: {
            projectId: project.id,
            day: LONG_AGO,
            dimension: "all",
            value: "",
            visits: 1,
            bounces: 1,
            seconds: 0n,
        },
    });
    await prisma.dailyDimension.create({
        data: {
            projectId: project.id,
            day: LONG_AGO,
            name: "page_view",
            dimension: "source",
            value: "(direct)",
            events: 1,
            visitors: 1,
        },
    });

    return { account, project };
}

async function leftoverCounts(projectId: string) {
    const [events, daily, userDays, dimensions, visits] = await Promise.all([
        prisma.event.count({ where: { projectId } }),
        prisma.dailyEventCount.count({ where: { projectId } }),
        prisma.userDay.count({ where: { projectId } }),
        prisma.dailyDimension.count({ where: { projectId } }),
        prisma.dailyVisit.count({ where: { projectId } }),
    ]);
    return { events, daily, userDays, dimensions, visits };
}

describe("purgeProjectRollups", () => {
    it("removes the rows no foreign key would have removed", async () => {
        // DailyEventCount and UserDay carry a bare projectId column with no
        // relation, so `onDelete: Cascade` never reaches them. Deleting a project
        // takes its events and leaves its totals behind forever.
        const { project } = await seedAccount();

        await purgeProjectRollups([project.id]);

        const left = await leftoverCounts(project.id);
        expect(left.daily).toBe(0);
        expect(left.userDays).toBe(0);
        expect(left.dimensions).toBe(0);
    });

    it("deletes DailyVisit rows with the project's other rollups", async () => {
        const { project } = await seedAccount();
        await prisma.dailyVisit.create({
            data: {
                projectId: project.id,
                day: new Date("2026-09-01T00:00:00.000Z"),
                dimension: "all",
                value: "",
                visits: 1,
                bounces: 1,
                seconds: 0n,
            },
        });
        await purgeProjectRollups([project.id]);
        expect(await prisma.dailyVisit.count({ where: { projectId: project.id } })).toBe(0);
    });

    it("does nothing when given no projects", async () => {
        // An account with no projects is ordinary, and `in: []` must not become a
        // delete that matches everything.
        const { project } = await seedAccount();

        await purgeProjectRollups([]);

        expect((await leftoverCounts(project.id)).daily).toBe(1);
    });
});

describe("deleteAccount", () => {
    it("refuses unless the account name is confirmed", async () => {
        const { account } = await seedAccount();

        const result = await deleteAccount(account.id, "wrong name");

        // Asserted as a whole object rather than field by field: the result is a
        // discriminated union, and reading .reason off the union needs narrowing
        // that a toBe on .deleted does not give the compiler.
        expect(result).toMatchObject({
            deleted: false,
            reason: "name-mismatch",
            accountName: ACCOUNT,
        });
        expect(await prisma.account.findUnique({ where: { id: account.id } })).not.toBeNull();
    });

    it("reports an unknown account instead of deleting nothing quietly", async () => {
        expect(await deleteAccount("no-such-account", ACCOUNT)).toMatchObject({
            deleted: false,
            reason: "no-such-account",
        });
    });

    it("removes the account, its projects and every trace of their data, and keeps logins", async () => {
        const { account, project } = await seedAccount();

        const result = await deleteAccount(account.id, ACCOUNT);

        expect(result).toMatchObject({
            deleted: true,
            accountName: ACCOUNT,
            members: 1,
            projects: 1,
            loginsRemoved: 0,
        });
        expect(await prisma.account.findUnique({ where: { id: account.id } })).toBeNull();
        expect(await prisma.user.findUnique({ where: { email: EMAIL } })).not.toBeNull();
        expect(await leftoverCounts(project.id)).toEqual({
            events: 0,
            daily: 0,
            userDays: 0,
            dimensions: 0,
            visits: 0,
        });
    });

    it("with removeOrphanLogins, removes only logins left with no account", async () => {
        const { account } = await seedAccount();
        const other = await prisma.account.create({ data: { name: ACCOUNT } });
        await prisma.user.create({
            data: {
                email: "elsewhere@purge.test",
                passwordHash: "hash",
                memberships: {
                    create: [
                        { accountId: account.id, role: "read" },
                        { accountId: other.id, role: "admin" },
                    ],
                },
            },
        });

        const result = await deleteAccount(account.id, ACCOUNT, { removeOrphanLogins: true });

        expect(result).toMatchObject({ deleted: true, members: 2, loginsRemoved: 1 });
        expect(await prisma.user.findUnique({ where: { email: EMAIL } })).toBeNull();
        expect(
            await prisma.user.findUnique({ where: { email: "elsewhere@purge.test" } }),
        ).not.toBeNull();
    });
});

describe("deleteAccount telling plug-ins of the logins it removes", () => {
    it("tells them of every orphan login, with the address it held, and of no other", async () => {
        const { account } = await seedAccount();
        const other = await prisma.account.create({ data: { name: ACCOUNT } });
        await prisma.user.create({
            data: {
                email: "elsewhere@purge.test",
                passwordHash: "hash",
                memberships: {
                    create: [
                        { accountId: account.id, role: "read" },
                        { accountId: other.id, role: "admin" },
                    ],
                },
            },
        });
        await prisma.user.create({
            data: {
                email: "second@purge.test",
                passwordHash: "hash",
                memberships: { create: { accountId: account.id, role: "write" } },
            },
        });
        const told: string[] = [];
        const result = await deleteAccount(account.id, ACCOUNT, {
            removeOrphanLogins: true,
            afterLoginDeleted: async ({ email }) => {
                // The row is gone by the time a plug-in hears of it.
                expect(await prisma.user.findUnique({ where: { email } })).toBeNull();
                told.push(email);
            },
        });
        expect(result).toMatchObject({ deleted: true, loginsRemoved: 2 });
        expect(told.sort()).toEqual([EMAIL, "second@purge.test"]);
    });

    it("tells of all the logins at once, so a plug-in that hangs costs one wait, not one each", async () => {
        const { account } = await seedAccount();
        await prisma.user.create({
            data: {
                email: "second@purge.test",
                passwordHash: "hash",
                memberships: { create: { accountId: account.id, role: "write" } },
            },
        });
        let running = 0;
        let peak = 0;
        const told: string[] = [];
        await deleteAccount(account.id, ACCOUNT, {
            removeOrphanLogins: true,
            afterLoginDeleted: async ({ email }) => {
                running += 1;
                peak = Math.max(peak, running);
                await new Promise((resolve) => setTimeout(resolve, 50));
                told.push(email);
                running -= 1;
            },
        });
        expect(told.sort()).toEqual([EMAIL, "second@purge.test"]);
        expect(peak).toBe(2);
    });

    it("keeps, and tells nobody of, a login that joins another account as it is removed", async () => {
        const { account } = await seedAccount();
        const other = await prisma.account.create({ data: { name: ACCOUNT } });
        // Between reading which logins are left with no account and deleting them,
        // the owner is let into another account.
        const transaction = prisma.$transaction.bind(prisma) as (
            work: (tx: unknown) => Promise<unknown>,
            options: unknown,
        ) => Promise<unknown>;
        const spy = vi.spyOn(prisma, "$transaction").mockImplementation(((
            work: (tx: unknown) => Promise<unknown>,
            options: unknown,
        ) =>
            transaction(async (tx) => {
                const client = tx as typeof prisma;
                let joined = false;
                const user = new Proxy(client.user, {
                    get(target, key) {
                        if (key !== "findMany" || joined) return Reflect.get(target, key);
                        return async (args: Parameters<typeof target.findMany>[0]) => {
                            const found = await target.findMany(args);
                            joined = true;
                            await client.membership.create({
                                data: { userId: found[0]!.id, accountId: other.id, role: "read" },
                            });
                            return found;
                        };
                    },
                });
                return work(
                    new Proxy(client, {
                        get: (target, key) => (key === "user" ? user : Reflect.get(target, key)),
                    }),
                );
            }, options)) as never);
        const told: string[] = [];
        try {
            const result = await deleteAccount(account.id, ACCOUNT, {
                removeOrphanLogins: true,
                afterLoginDeleted: async ({ email }) => void told.push(email),
            });
            expect(result).toMatchObject({ deleted: true, loginsRemoved: 0 });
        } finally {
            spy.mockRestore();
        }

        expect(told).toEqual([]);
        expect(await prisma.user.findUnique({ where: { email: EMAIL } })).not.toBeNull();
    });

    it("tells them of nothing when the logins stay", async () => {
        const { account } = await seedAccount();
        const told: string[] = [];
        await deleteAccount(account.id, ACCOUNT, {
            afterLoginDeleted: async ({ email }) => void told.push(email),
        });
        expect(told).toEqual([]);
    });
});

describe("listAccounts", () => {
    it("names each account with its id and members, so an operator can confirm one", async () => {
        const { account } = await seedAccount();

        const mine = (await listAccounts()).find((row) => row.id === account.id);

        expect(mine?.name).toBe(ACCOUNT);
        expect(mine?.members).toEqual([{ email: EMAIL, role: "admin" }]);
        expect(mine?.projects).toBe(1);
    });
});
