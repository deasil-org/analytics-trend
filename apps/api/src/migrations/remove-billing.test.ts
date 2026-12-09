import { randomBytes } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import pg from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

// The migration that drops the billing columns and tables, run on a database
// that holds billing data: everything else stays. Every migration is replayed
// in a scratch schema of its own, so the shared test database is untouched.

const MIGRATIONS = new URL("../../prisma/migrations/", import.meta.url);
const DROP = "20261208120000_remove_billing";
const schema = `remove_billing_${randomBytes(4).toString("hex")}`;
const client = new pg.Client({ connectionString: process.env.DATABASE_URL });
const names = readdirSync(MIGRATIONS, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .toSorted();
const run = (name: string) =>
    client.query(readFileSync(new URL(`${name}/migration.sql`, MIGRATIONS), "utf8"));
const columns = async (table: string) =>
    (
        await client.query<{ column_name: string }>(
            "select column_name from information_schema.columns where table_schema = $1 and table_name = $2",
            [schema, table],
        )
    ).rows.map((row) => row.column_name);
const tables = async () =>
    (
        await client.query<{ table_name: string }>(
            "select table_name from information_schema.tables where table_schema = $1",
            [schema],
        )
    ).rows.map((row) => row.table_name);

beforeAll(async () => {
    await client.connect();
    await client.query(`create schema "${schema}"`);
    await client.query(`set search_path to "${schema}"`);
    expect(names).toContain(DROP);
    // Everything before the drop, as the database stands today.
    for (const name of names.filter((name) => name < DROP)) await run(name);
    await client.query(`
        insert into "Account" (id, name, plan, "trialEndsAt", "pausedFor", "billingStatus", "billingCustomerId", "renewsAt", "lapsedAt", "refusedAt")
            values ('a1', 'Acme', 'growth', now(), now(), 'active', 'cus_1', now(), now(), now());
        insert into "User" (id, email, "passwordHash") values ('u1', 'a@acme.test', 'x');
        insert into "Membership" ("accountId", "userId", role) values ('a1', 'u1', 'admin');
        insert into "Project" (id, name, kind, "writeKey", "accountId") values ('p1', 'Site', 'web', 'wk_drop_test', 'a1');
        insert into "Event" ("projectId", name, "anonymousId", ts, client, "clientVersion") values ('p1', 'page_view', 'anon', now(), 'web', '1.0.0');
        insert into "PlanChange" (id, "accountId", "from", "to", source) values ('pc1', 'a1', 'trial', 'growth', 'operator');
        insert into "UsageNotice" ("accountId", month, level) values ('a1', now(), '80');
        insert into "BillingSettings" (id, "openedAt") values (1, now());
        insert into "BillingNotice" ("accountId", key) values ('a1', 'trial-14');
        insert into "BillingEvent" (id) values ('evt_1');
    `);
    await run(DROP);
});

afterAll(async () => {
    await client.query(`drop schema "${schema}" cascade`);
    await client.end();
});

describe("dropping billing", () => {
    it("leaves the account, its login, membership, project and events", async () => {
        const count = async (table: string) =>
            Number((await client.query(`select count(*) from "${table}"`)).rows[0].count);
        expect(await count("Account")).toBe(1);
        expect(await count("User")).toBe(1);
        expect(await count("Membership")).toBe(1);
        expect(await count("Project")).toBe(1);
        expect(await count("Event")).toBe(1);
        expect(
            (await client.query(`select name from "Account" where id = 'a1'`)).rows[0].name,
        ).toBe("Acme");
    });

    it("drops every billing column from Account", async () => {
        const left = await columns("Account");
        for (const column of [
            "plan",
            "trialEndsAt",
            "overLimitFor",
            "pausedFor",
            "billingStatus",
            "billingInterval",
            "billingCurrency",
            "billingCustomerId",
            "billingSubscriptionId",
            "renewsAt",
            "lapsedAt",
            "dataRemovedAt",
            "refusedAt",
            "welcomedAt",
        ]) {
            expect(left).not.toContain(column);
        }
        expect(left).toEqual(expect.arrayContaining(["id", "name", "timeZone", "createdAt"]));
    });

    it("drops the billing tables", async () => {
        const left = await tables();
        for (const table of [
            "PlanChange",
            "UsageNotice",
            "BillingSettings",
            "BillingNotice",
            "BillingEvent",
        ])
            expect(left).not.toContain(table);
    });
});
