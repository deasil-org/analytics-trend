import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import { buildApp } from "../app.ts";
import { prisma } from "../db.ts";
import { provisionProject } from "../provision.ts";
import { fillDemoIfOn } from "./fill.ts";

// The demo, in either edition, exists only with DEMO=on: off, its routes are
// unknown and nothing makes its made-up data.

const ACCOUNT = "vitest-demo-switch";
const HOUR = 3_600_000;
let projectId = "";
const app = buildApp({ sendMail: async () => "sent" });

beforeAll(async () => {
    await prisma.account.deleteMany({ where: { name: { startsWith: ACCOUNT } } });
    ({ projectId } = await provisionProject(ACCOUNT, "switch", "web"));
});

afterEach(() => {
    process.env.DEMO = "on";
});

afterAll(async () => {
    await prisma.event.deleteMany({ where: { projectId } });
    await prisma.userDay.deleteMany({ where: { projectId } });
    await prisma.account.deleteMany({ where: { name: { startsWith: ACCOUNT } } });
    await app.close();
});

async function makeDemoTwoHoursBehind() {
    await prisma.event.deleteMany({ where: { projectId } });
    await prisma.project.update({
        where: { id: projectId },
        data: {
            isDemo: true,
            demoFilledUntil: new Date(Math.floor(Date.now() / HOUR) * HOUR - 2 * HOUR),
        },
    });
}

describe("with DEMO off", () => {
    it("has no demo routes", async () => {
        process.env.DEMO = "";
        expect((await app.inject({ method: "GET", url: "/api/demo/projects" })).statusCode).toBe(
            404,
        );
        expect(
            (await app.inject({ method: "GET", url: `/api/demo/projects/${projectId}/overview` }))
                .statusCode,
        ).toBe(404);
    });

    it("makes no demo data", async () => {
        await makeDemoTwoHoursBehind();
        process.env.DEMO = "off";
        await fillDemoIfOn({ projectIds: [projectId] });
        expect(await prisma.event.count({ where: { projectId } })).toBe(0);
    });
});

describe("with DEMO=on", () => {
    it("serves the demo", async () => {
        expect((await app.inject({ method: "GET", url: "/api/demo/projects" })).statusCode).toBe(
            200,
        );
    });

    it("makes the hours it is behind", async () => {
        await makeDemoTwoHoursBehind();
        await fillDemoIfOn({ projectIds: [projectId] });
        expect(await prisma.event.count({ where: { projectId } })).toBeGreaterThan(0);
    });
});
