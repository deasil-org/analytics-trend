import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { buildApp } from "../app.ts";
import { prisma } from "../db.ts";

// The assembled app records what its routes send, without each route
// remembering to.

const DOMAIN = "@kinds.test";
const apps: ReturnType<typeof buildApp>[] = [];
const clean = async () => {
    await prisma.emailLog.deleteMany({ where: { to: { endsWith: DOMAIN } } });
    await prisma.user.deleteMany({ where: { email: { endsWith: DOMAIN } } });
    await prisma.account.deleteMany({ where: { name: { startsWith: "vitest-kinds" } } });
};
beforeEach(clean);
afterAll(async () => {
    await clean();
    await Promise.all(apps.map((app) => app.close()));
    await prisma.$disconnect();
});

describe("the assembled app records its email", () => {
    it("records the confirmation sent at signup and the reset asked for later", async () => {
        const before = process.env.SIGNUP;
        process.env.SIGNUP = "open";
        try {
            const app = buildApp({ sendMail: async () => "sent" });
            apps.push(app);
            await app.inject({
                method: "POST",
                url: "/api/signup",
                payload: {
                    email: `new${DOMAIN}`,
                    accountName: "vitest-kinds",
                    password: "a-long-enough-password",
                },
            });
            await app.inject({
                method: "POST",
                url: "/api/password-reset",
                payload: { email: `new${DOMAIN}` },
            });
            // Neither route awaits its email, so wait for both records.
            await expect
                .poll(async () =>
                    (await prisma.emailLog.findMany({ where: { to: `new${DOMAIN}` } }))
                        .map((row) => row.kind)
                        .sort(),
                )
                .toEqual(["confirmation", "reset"]);
        } finally {
            if (before === undefined) delete process.env.SIGNUP;
            else process.env.SIGNUP = before;
        }
    });
});
