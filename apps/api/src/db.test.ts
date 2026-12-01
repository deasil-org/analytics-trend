import { afterAll, expect, it } from "vitest";
import { prisma } from "./db.ts";

afterAll(async () => {
    await prisma.account.deleteMany({ where: { name: "vitest-db-smoke" } });
    await prisma.$disconnect();
});

it("creates an account with a project", async () => {
    const account = await prisma.account.create({
        data: {
            name: "vitest-db-smoke",
            projects: { create: { name: "smoke", kind: "extension", writeKey: "wk_smoke_test" } },
        },
        include: { projects: true },
    });

    expect(account.projects).toHaveLength(1);
    expect(account.projects[0]?.writeKey).toBe("wk_smoke_test");
});
