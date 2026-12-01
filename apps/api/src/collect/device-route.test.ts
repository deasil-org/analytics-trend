import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { buildApp } from "../app.ts";
import { prisma } from "../db.ts";
import { provisionProject } from "../provision.ts";

const ACCOUNT = "vitest-device-route";
const ANON = "dddddddd-bbbb-cccc-dddd-eeeeeeeeeeee";
const CHROME =
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/129.0.0.0 Safari/537.36";

let projectId: string;
let writeKey: string;
const app = buildApp({ sendMail: async () => "sent" as const });

beforeAll(async () => {
    ({ projectId, writeKey } = await provisionProject(ACCOUNT, "device-route-project", "web"));
});

beforeEach(async () => {
    await prisma.event.deleteMany({ where: { projectId } });
    await prisma.userDay.deleteMany({ where: { projectId } });
});

afterAll(async () => {
    await prisma.userDay.deleteMany({ where: { projectId } });
    await prisma.account.deleteMany({ where: { name: ACCOUNT } });
    await app.close();
    await prisma.$disconnect();
});

function collect(headers: Record<string, string | string[]>) {
    return app.inject({
        method: "POST",
        url: "/v1/collect",
        headers: { "content-type": "application/json", ...headers },
        payload: {
            writeKey,
            client: "web",
            clientVersion: "0.2.0",
            anonymousId: ANON,
            events: [{ name: "page_view", ts: new Date().toISOString() }],
        },
    });
}

describe("POST /v1/collect and devices", () => {
    it("stores the visitor's browser, OS and device", async () => {
        const response = await collect({ "user-agent": CHROME });

        expect(response.json()).toMatchObject({ accepted: 1 });
        const row = await prisma.userDay.findFirstOrThrow({ where: { projectId } });
        expect(row).toMatchObject({ browser: "Chrome", os: "Windows", device: "desktop" });
    });

    it("names the browser from Sec-CH-UA when it names one", async () => {
        await collect({
            "user-agent": CHROME,
            "sec-ch-ua": `"Brave";v="129", "Chromium";v="129", "Not_A Brand";v="24"`,
        });

        const row = await prisma.userDay.findFirstOrThrow({ where: { projectId } });
        expect(row.browser).toBe("Brave");
    });

    it("reads a repeated Sec-CH-UA as one list, as HTTP defines it", async () => {
        // Node joins a repeated header with commas rather than handing over an
        // array, so the first known brand across both copies decides.
        const response = await collect({
            "user-agent": CHROME,
            "sec-ch-ua": [`"Brave";v="1"`, `"Opera";v="1"`],
        });

        expect(response.statusCode).toBe(202);
        const row = await prisma.userDay.findFirstOrThrow({ where: { projectId } });
        expect(row.browser).toBe("Brave");
    });

    it("keeps a server-side sender's events without recording a device", async () => {
        const response = await collect({ "user-agent": "curl/8.4.0" });

        expect(response.json()).toMatchObject({ accepted: 1 });
        const row = await prisma.userDay.findFirstOrThrow({ where: { projectId } });
        expect(row).toMatchObject({ browser: null, os: null, device: null });
    });

    it("drops a crawler and says so", async () => {
        const response = await collect({
            "user-agent":
                "Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)",
        });

        expect(response.statusCode).toBe(202);
        expect(response.json()).toEqual({
            accepted: 0,
            rejectedNames: [],
            invalidEvents: [],
            filtered: "bot",
        });
        expect(await prisma.event.count({ where: { projectId } })).toBe(0);
        expect(await prisma.userDay.count({ where: { projectId } })).toBe(0);
    });
});
