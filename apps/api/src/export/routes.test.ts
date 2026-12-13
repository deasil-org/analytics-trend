import { PassThrough, Writable } from "node:stream";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { hashPassword } from "../accounts/auth.ts";
import { coverageStart } from "../analytics/scope.ts";
import { buildApp } from "../app.ts";
import { prisma } from "../db.ts";
import { claimExport, releaseExport, writerFor } from "./routes.ts";
import { injectSignIn } from "../two-factor/test-sign-in.ts";
import { listEveryProject } from "../test-utils/member-projects.ts";

// The raw events export: Admins only, the last 90 days
// at most, and every visitor's identifier replaced by a token that matches
// within one file only.

const DOMAIN = "@export-routes.test";
const ACCOUNT = "vitest-export-routes";
const logs: string[] = [];
const logStream = new Writable({
    write(chunk, _encoding, done) {
        logs.push(String(chunk));
        done();
    },
});
const app = buildApp({ sendMail: async () => "sent" as const, logStream });
let projectId = "";
const cookies: Record<string, string> = {};

async function clean() {
    await prisma.user.deleteMany({ where: { email: { endsWith: DOMAIN } } });
    await prisma.account.deleteMany({ where: { name: ACCOUNT } });
}

beforeEach(async () => {
    await clean();
    const account = await prisma.account.create({ data: { name: ACCOUNT } });
    projectId = (
        await prisma.project.create({
            data: {
                name: "Recipe Box",
                kind: "web",
                writeKey: "wk_export_routes",
                accountId: account.id,
            },
        })
    ).id;
    for (const role of ["read", "write", "admin"] as const) {
        await prisma.user.create({
            data: {
                email: `${role}${DOMAIN}`,
                passwordHash: await hashPassword("a-long-enough-password"),
                memberships: { create: { accountId: account.id, role } },
            },
        });
        await listEveryProject(account.id);
        cookies[role] = (
            await injectSignIn(app, {
                headers: { "content-type": "application/json" },
                payload: { email: `${role}${DOMAIN}`, password: "a-long-enough-password" },
            })
        ).headers["set-cookie"] as string;
    }
});

afterAll(async () => {
    await clean();
    await app.close();
    await prisma.$disconnect();
});

const now = () => new Date();
const hoursAgo = (hours: number) => new Date(now().getTime() - hours * 3_600_000);

async function events(rows: { anonymousId: string; name?: string; ts: Date; props?: object }[]) {
    await prisma.event.createMany({
        data: rows.map((row) => ({
            projectId,
            name: row.name ?? "page_view",
            anonymousId: row.anonymousId,
            ts: row.ts,
            client: "web",
            clientVersion: "0.5.0",
            country: "CA",
            ...(row.props ? { props: row.props } : {}),
        })),
    });
}

const download = (role: string, query = "range=7") =>
    app.inject({
        method: "GET",
        url: `/api/projects/${projectId}/export/events.csv?${query}`,
        headers: { cookie: cookies[role]! },
    });

function rowsOf(body: string) {
    const lines = body
        .replace(/^﻿/, "")
        .split("\r\n")
        .filter((line) => line && !line.startsWith("#"));
    return { header: lines[0], rows: lines.slice(1).map((line) => line.split(",")) };
}

describe("GET /api/projects/:id/export/events.csv", () => {
    it("is for Admins only", async () => {
        expect((await download("read")).statusCode).toBe(403);
        expect((await download("write")).statusCode).toBe(403);
        expect((await download("admin")).statusCode).toBe(200);
    });

    it("downloads as a CSV file, never cached", async () => {
        const response = await download("admin");
        expect(response.headers["content-type"]).toBe("text/csv; charset=utf-8");
        expect(response.headers["cache-control"]).toBe("no-store");
        expect(response.headers["content-disposition"]).toMatch(
            /^attachment; filename="recipe-box-events-\d{4}-\d{2}-\d{2}-to-\d{4}-\d{2}-\d{2}\.csv"$/,
        );
        expect(response.body.startsWith("﻿# Raw events from ")).toBe(true);
        expect(rowsOf(response.body).header).toBe(
            "time,event,visitor,client,client_version,app_version,country,properties",
        );
    });

    it("replaces every identifier with a token that matches within the file only", async () => {
        await events([
            { anonymousId: "visitor-identifier-one", ts: hoursAgo(3), props: { $path: "/" } },
            { anonymousId: "visitor-identifier-one", ts: hoursAgo(2), name: "signup" },
            { anonymousId: "visitor-identifier-two", ts: hoursAgo(1) },
        ]);
        const first = await download("admin");
        const second = await download("admin");
        expect(first.body).not.toContain("visitor-identifier-");
        const tokens = rowsOf(first.body).rows.map((row) => row[2]);
        expect(tokens[0]).toMatch(/^[0-9a-f]{16}$/);
        expect(tokens[0]).toBe(tokens[1]);
        expect(tokens[2]).not.toBe(tokens[0]);
        expect(rowsOf(second.body).rows[0]![2]).not.toBe(tokens[0]);
        expect(first.body).toContain('"{""$path"":""/""}"');
    });

    it("covers the last 90 days at most, and says from when", async () => {
        const response = await download("admin", "range=365");
        expect(response.body).toContain(
            `# Raw events from ${coverageStart(now()).toISOString().slice(0, 10)} to `,
        );
    });

    it("writes every event once, in time order, across batches", async () => {
        const at = hoursAgo(5);
        // 5,001 events, the first two sharing a timestamp, so the 5,000-row batch
        // boundary falls between events with the same time.
        await events(
            Array.from({ length: 5_001 }, (_, index) => ({
                anonymousId: `v${index}`,
                ts: index < 2 ? at : new Date(at.getTime() + index * 1_000),
            })),
        );
        const { rows } = rowsOf((await download("admin")).body);
        expect(rows).toHaveLength(5_001);
        const times = rows.map((row) => row[0]!);
        expect([...times].sort()).toEqual(times);
    }, 60_000);

    it("runs one export per project at a time", async () => {
        expect(claimExport(projectId)).toBe(true);
        try {
            const busy = await download("admin");
            expect(busy.statusCode).toBe(409);
            expect(busy.json()).toEqual({ error: "An export is already running." });
        } finally {
            releaseExport(projectId);
        }
        expect((await download("admin")).statusCode).toBe(200);
    });

    it("logs who exported what and how many rows, never a token or an identifier", async () => {
        await events([{ anonymousId: "visitor-identifier-log", ts: hoursAgo(1) }]);
        logs.length = 0;
        const body = (await download("admin")).body;
        const line = logs
            .map((each) => JSON.parse(each) as Record<string, unknown>)
            .find((each) => each.msg === "events exported");
        expect(line).toMatchObject({ projectId, rows: 1 });
        expect(JSON.stringify(line)).not.toContain("visitor-identifier-log");
        expect(JSON.stringify(line)).not.toContain(rowsOf(body).rows[0]![2]);
    });

    it("has no demo route", async () => {
        const response = await app.inject({
            method: "GET",
            url: `/api/demo/projects/${projectId}/export/events.csv`,
        });
        expect(response.statusCode).toBe(404);
    });
});

describe("an export whose browser went away", () => {
    it("stops writing rather than waiting forever for a stream nobody reads", async () => {
        const stream = new PassThrough({ highWaterMark: 1 });
        const write = writerFor(stream);
        // Fill the buffer so the next write must wait for a drain…
        const waiting = write("x".repeat(1_000));
        // …that never comes, because the connection closed.
        stream.destroy();
        await expect(waiting).rejects.toThrow("The export's connection closed.");
        await expect(write("more")).rejects.toThrow("The export's connection closed.");
    });
});

describe("an export in progress", () => {
    it("holds the project's slot until the download ends, not just until the request is read", async () => {
        // Enough rows that the download outgrows the connection's buffers, and a
        // reader that does not read, so the export is still streaming.
        await events(
            Array.from({ length: 6_000 }, (_, index) => ({
                anonymousId: `slow-${index}`,
                ts: new Date(hoursAgo(10).getTime() + index * 1_000),
                props: { $path: `/${"p".repeat(127)}`, note: "n".repeat(2_000) },
            })),
        );
        // A reader that does not read: the body is left as an unread stream, so
        // the export waits on it, as it would on a slow browser.
        const response = await app.inject({
            method: "GET",
            url: `/api/projects/${projectId}/export/events.csv?range=7`,
            headers: { cookie: cookies.admin! },
            payloadAsStream: true,
        });
        expect(response.statusCode).toBe(200);
        logs.length = 0;
        await new Promise((resolve) => setTimeout(resolve, 500));

        // Still streaming: about 12 MB nobody has read.
        expect(logs.some((line) => line.includes("events exported"))).toBe(false);
        expect(claimExport(projectId)).toBe(false);

        // Read to the end: the download is over, and the slot is free again. (A
        // browser leaving part-way is the writerFor test above: inject's stand-in
        // response has no socket to close.)
        for await (const _ of response.stream()) {
            // drained
        }
        await new Promise((resolve) => setTimeout(resolve, 200));
        expect(claimExport(projectId)).toBe(true);
        releaseExport(projectId);
    }, 60_000);
});
