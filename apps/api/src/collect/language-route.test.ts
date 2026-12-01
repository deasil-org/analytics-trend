import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { buildApp } from "../app.ts";
import { prisma } from "../db.ts";
import { provisionProject } from "../provision.ts";

const ACCOUNT = "vitest-language-route";
const ANON = "eeeeeeee-bbbb-cccc-dddd-eeeeeeeeeeee";
const CHROME =
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/129.0.0.0 Safari/537.36";

let projectId: string;
let writeKey: string;
const app = buildApp({ sendMail: async () => "sent" as const });

beforeAll(async () => {
    ({ projectId, writeKey } = await provisionProject(ACCOUNT, "language-route-project", "web"));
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

function collect(headers: Record<string, string>) {
    return app.inject({
        method: "POST",
        url: "/v1/collect",
        headers: { "content-type": "application/json", "user-agent": CHROME, ...headers },
        payload: {
            writeKey,
            client: "web",
            clientVersion: "0.2.0",
            anonymousId: ANON,
            events: [{ name: "page_view", ts: new Date().toISOString() }],
        },
    });
}

describe("POST /v1/collect and languages", () => {
    it("stores the visitor's primary language", async () => {
        const response = await collect({ "accept-language": "pt-BR,pt;q=0.9,en;q=0.8" });
        expect(response.json()).toMatchObject({ accepted: 1 });
        expect((await prisma.userDay.findFirstOrThrow({ where: { projectId } })).language).toBe(
            "pt",
        );
    });

    it("keeps the first known language of the day", async () => {
        await collect({});
        await collect({ "accept-language": "fr-CA" });
        await collect({ "accept-language": "de" });
        expect((await prisma.userDay.findFirstOrThrow({ where: { projectId } })).language).toBe(
            "fr",
        );
    });

    it("accepts the batch and stores nothing for a hostile header", async () => {
        const response = await collect({
            "accept-language": `'; DROP TABLE "UserDay";--,${"x".repeat(5000)}`,
        });
        expect(response.json()).toMatchObject({ accepted: 1 });
        expect(
            (await prisma.userDay.findFirstOrThrow({ where: { projectId } })).language,
        ).toBeNull();
    });

    it("never echoes the header, even in a refusal", async () => {
        const response = await app.inject({
            method: "POST",
            url: "/v1/collect",
            headers: {
                "content-type": "application/json",
                "user-agent": CHROME,
                "accept-language": "zz-SECRETVALUE",
            },
            payload: {
                writeKey: "wk_nope",
                client: "web",
                clientVersion: "0.2.0",
                anonymousId: ANON,
                events: [],
            },
        });
        expect(response.body).not.toContain("SECRETVALUE");
    });
});
