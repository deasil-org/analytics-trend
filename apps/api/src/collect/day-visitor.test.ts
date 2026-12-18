import { afterAll, describe, expect, it } from "vitest";
import { prisma } from "../db.ts";
import { ensureDemo } from "../demo/setup.ts";
import { provisionProject } from "../provision.ts";
import { daySecret, dayVisitorId } from "./day-visitor.ts";

const ACCOUNT = "vitest-day-visitor";
const DEMO_ACCOUNT = "vitest-day-visitor-demo";

// Days long past, so these tests never delete the secret that other test files
// running at the same moment are using for today.
const TEST_DAYS = { lt: new Date("2002-01-01T00:00:00Z") };

afterAll(async () => {
    await prisma.daySecret.deleteMany({ where: { day: TEST_DAYS } });
    await prisma.account.deleteMany({ where: { name: { in: [ACCOUNT, DEMO_ACCOUNT] } } });
    await prisma.$disconnect();
});

const base = {
    secret: Buffer.alloc(32, 1),
    projectId: "project-a",
    ip: "203.0.113.7",
    userAgent: "Mozilla/5.0 (Windows NT 10.0; Win64; x64) Firefox/140.0",
};

describe("dayVisitorId", () => {
    it("the same visitor on the same day gets the same ID", () => {
        const id = dayVisitorId(base);
        expect(dayVisitorId({ ...base })).toBe(id);
        expect(id).toMatch(/^d_[A-Za-z0-9_-]{22}$/);
    });

    it("another day's secret, project, address or browser gives another ID", () => {
        const id = dayVisitorId(base);
        expect(dayVisitorId({ ...base, secret: Buffer.alloc(32, 2) })).not.toBe(id);
        expect(dayVisitorId({ ...base, projectId: "project-b" })).not.toBe(id);
        expect(dayVisitorId({ ...base, ip: "203.0.113.8" })).not.toBe(id);
        expect(dayVisitorId({ ...base, userAgent: "Mozilla/5.0 Chrome/140.0" })).not.toBe(id);
        // The separator keeps one field from running into the next.
        expect(dayVisitorId({ ...base, projectId: "ab", ip: "c" })).not.toBe(
            dayVisitorId({ ...base, projectId: "a", ip: "bc" }),
        );
    });

    it("a request with no User-Agent or an IPv6 address is still counted", () => {
        expect(dayVisitorId({ ...base, userAgent: "", ip: "2001:db8::1" })).toMatch(
            /^d_[A-Za-z0-9_-]{22}$/,
        );
    });
});

describe("daySecret", () => {
    it("one secret a day, even when two batches ask at once", async () => {
        const now = new Date("2001-01-02T10:00:00Z");
        const [a, b] = await Promise.all([daySecret(now), daySecret(now)]);
        expect(a.length).toBe(32);
        expect(a.equals(b)).toBe(true);
        const rows = await prisma.daySecret.findMany({
            where: { day: new Date("2001-01-02T00:00:00Z") },
        });
        // At most one: the hourly rollup, run by another test file, may already
        // have deleted this long-finished day.
        expect(rows.length).toBeLessThanOrEqual(1);
        for (const row of rows) expect(Buffer.from(row.secret).equals(a)).toBe(true);
    });

    it("yesterday's secret is deleted when today's is used", async () => {
        await prisma.daySecret.create({
            data: { day: new Date("2001-02-01T00:00:00Z"), secret: Buffer.alloc(32, 7) },
        });
        const today = await daySecret(new Date("2001-02-02T00:30:00Z"));
        expect(today.equals(Buffer.alloc(32, 7))).toBe(false);
        expect(
            await prisma.daySecret.count({ where: { day: new Date("2001-02-01T00:00:00Z") } }),
        ).toBe(0);
    });
});

describe("the storage setting", () => {
    it("a new project stores nothing, and a demo project keeps its ID", async () => {
        const { projectId } = await provisionProject(ACCOUNT, "day-visitor-project", "web");
        const project = await prisma.project.findUniqueOrThrow({ where: { id: projectId } });
        expect(project.storage).toBe(false);

        const demo = await ensureDemo({ accountName: DEMO_ACCOUNT, fill: false });
        const demos = await prisma.project.findMany({ where: { id: { in: demo.projectIds } } });
        expect(demos.length).toBeGreaterThan(0);
        expect(demos.every((p) => p.storage)).toBe(true);
    });
});
