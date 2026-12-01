import { afterAll, describe, expect, it } from "vitest";
import { prisma } from "./db.ts";
import { generateWriteKey, provisionProject } from "./provision.ts";

const ACCOUNT = "vitest-provision";

afterAll(async () => {
    await prisma.account.deleteMany({ where: { name: ACCOUNT } });
    await prisma.$disconnect();
});

describe("provisioning", () => {
    it("generates prefixed, unique write keys", () => {
        const a = generateWriteKey();
        const b = generateWriteKey();
        expect(a.startsWith("wk_")).toBe(true);
        expect(a).not.toBe(b);
    });

    it("creates an account and project and returns the write key", async () => {
        const result = await provisionProject(ACCOUNT, "my-extension", "extension");

        const project = await prisma.project.findUnique({ where: { id: result.projectId } });
        expect(project?.name).toBe("my-extension");
        expect(project?.writeKey).toBe(result.writeKey);
    });

    it("provisions an App project", async () => {
        const result = await provisionProject(ACCOUNT, "my-app", "app");
        expect(
            (await prisma.project.findUniqueOrThrow({ where: { id: result.projectId } })).kind,
        ).toBe("app");
    });

    it("reuses an existing account of the same name", async () => {
        const first = await provisionProject(ACCOUNT, "project-one", "extension");
        const second = await provisionProject(ACCOUNT, "project-two", "web");
        expect(second.accountId).toBe(first.accountId);
    });
});
