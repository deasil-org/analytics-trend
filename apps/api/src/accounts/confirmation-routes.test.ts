import { afterAll, afterEach, beforeEach, describe, expect, it } from "vitest";
import { buildApp } from "../app.ts";
import { prisma } from "../db.ts";
import type { Mail, MailSender } from "../mail/send.ts";
import { injectSetUp } from "../two-factor/test-sign-in.ts";

const PASSWORD = "a-long-enough-password";
const apps: ReturnType<typeof buildApp>[] = [];
let outbox: Mail[] = [];
const intoOutbox: MailSender = async (mail) => {
    outbox.push(mail);
    return "sent";
};

function buildTestApp() {
    const app = buildApp({ sendMail: intoOutbox });
    apps.push(app);
    return app;
}

async function clean() {
    await prisma.user.deleteMany({ where: { email: { endsWith: "@confirmation.test" } } });
    await prisma.account.deleteMany({ where: { name: { startsWith: "vitest-confirmation" } } });
}

const before = process.env.SIGNUP;
beforeEach(async () => {
    process.env.SIGNUP = "open";
    outbox = [];
    await clean();
});
afterEach(() => {
    if (before === undefined) delete process.env.SIGNUP;
    else process.env.SIGNUP = before;
});
afterAll(async () => {
    await clean();
    await Promise.all(apps.map((app) => app.close()));
    await prisma.$disconnect();
});

// Signing up sends the confirmation without waiting for it, so a test that
// reads the outbox waits for the message to land.
async function delivered(count = 1): Promise<Mail[]> {
    for (let i = 0; i < 50 && outbox.length < count; i++)
        await new Promise((resolve) => setTimeout(resolve, 20));
    return outbox;
}

async function signUp(app: ReturnType<typeof buildApp>, email = "new@confirmation.test") {
    const response = await injectSetUp(app, {
        method: "POST",
        url: "/api/signup",
        payload: { email, password: PASSWORD, accountName: "vitest-confirmation" },
    });
    expect(response.statusCode).toBe(201);
    return {
        cookie: response.headers["set-cookie"] as string,
        accountId: response.json().accountId as string,
    };
}

const tokenIn = (mail: Mail) => /confirm-email\/([A-Za-z0-9_-]{43})/.exec(mail.text)![1]!;

async function me(app: ReturnType<typeof buildApp>, cookie: string) {
    return (await app.inject({ method: "GET", url: "/api/me", headers: { cookie } })).json();
}

describe("confirming an email address", () => {
    it("sends a link on signup, and the new login starts unconfirmed", async () => {
        const app = buildTestApp();
        const { cookie } = await signUp(app);

        const [mail] = await delivered();
        expect(mail!.to).toBe("new@confirmation.test");
        expect((await me(app, cookie)).emailConfirmed).toBe(false);
    });

    it("shows the address for a live link and changes nothing", async () => {
        const app = buildTestApp();
        const { cookie } = await signUp(app);
        const token = tokenIn((await delivered())[0]!);

        const response = await app.inject({
            method: "GET",
            url: `/api/email-confirmation/${token}`,
        });

        expect(response.json()).toEqual({ email: "new@confirmation.test" });
        expect((await me(app, cookie)).emailConfirmed).toBe(false);
    });

    it("confirms with a POST, once", async () => {
        const app = buildTestApp();
        const { cookie } = await signUp(app);
        const token = tokenIn((await delivered())[0]!);

        const first = await app.inject({ method: "POST", url: `/api/email-confirmation/${token}` });
        const again = await app.inject({ method: "POST", url: `/api/email-confirmation/${token}` });

        expect(first.statusCode).toBe(204);
        expect((await me(app, cookie)).emailConfirmed).toBe(true);
        expect(again.statusCode).toBe(404);
        expect(again.json().error).toBe("This link has expired or has already been used.");
    });

    it("answers 404 for a link that never existed", async () => {
        const response = await buildTestApp().inject({
            method: "GET",
            url: `/api/email-confirmation/${"x".repeat(43)}`,
        });
        expect(response.statusCode).toBe(404);
    });

    it("sends a new link on request, three a day in all", async () => {
        const app = buildTestApp();
        const { cookie } = await signUp(app);
        await delivered();

        const second = await app.inject({
            method: "POST",
            url: "/api/email-confirmation",
            headers: { cookie },
        });
        const third = await app.inject({
            method: "POST",
            url: "/api/email-confirmation",
            headers: { cookie },
        });
        const fourth = await app.inject({
            method: "POST",
            url: "/api/email-confirmation",
            headers: { cookie },
        });

        expect([second.json(), third.json()]).toEqual([{ sent: true }, { sent: true }]);
        expect(fourth.statusCode).toBe(429);
        expect(fourth.json().error).toBe(
            "Three links have been sent today. Check your spam folder, or try again tomorrow.",
        );
        expect(outbox).toHaveLength(3);
    });

    it("sends nothing to a login that is already confirmed", async () => {
        const app = buildTestApp();
        const { cookie } = await signUp(app);
        const token = tokenIn((await delivered())[0]!);
        await app.inject({ method: "POST", url: `/api/email-confirmation/${token}` });

        const response = await app.inject({
            method: "POST",
            url: "/api/email-confirmation",
            headers: { cookie },
        });

        expect(response.json()).toEqual({ confirmed: true });
        expect(outbox).toHaveLength(1);
    });

    // The screen says "we sent" only when a provider took the message, the rule
    // every email in this product follows (mail/send.ts; review M1).
    it("says so when the email could not be sent", async () => {
        const app = buildApp({
            sendMail: async () => {
                throw new Error("smtp down");
            },
        });
        apps.push(app);
        const { cookie } = await signUp(app, "nomail@confirmation.test");

        const response = await app.inject({
            method: "POST",
            url: "/api/email-confirmation",
            headers: { cookie },
        });

        expect(response.statusCode).toBe(503);
        expect(response.json().error).toBe(
            "The email could not be sent. Try again in a few minutes.",
        );
    });

    // The link is sent after the answer goes back. A login deleted in that gap
    // makes saving the link fail; that failure must be logged, not left as an
    // unhandled rejection, which would end the process.
    it("survives the login disappearing before its link is saved", async () => {
        const rejections: unknown[] = [];
        const record = (reason: unknown) => rejections.push(reason);
        process.on("unhandledRejection", record);
        try {
            const app = buildTestApp();
            await signUp(app, "gone@confirmation.test");
            await prisma.user.deleteMany({ where: { email: "gone@confirmation.test" } });
            await new Promise((resolve) => setTimeout(resolve, 300));
            expect(rejections).toEqual([]);
        } finally {
            process.off("unhandledRejection", record);
        }
    });

    it("needs a session to send a new link", async () => {
        const response = await buildTestApp().inject({
            method: "POST",
            url: "/api/email-confirmation",
        });
        expect(response.statusCode).toBe(401);
    });
});

describe("inviting before confirming", () => {
    it("is refused, for a new invitation and a renewal alike", async () => {
        const app = buildTestApp();
        const { cookie, accountId } = await signUp(app);
        await delivered();
        // An invitation made directly, standing for one sent before signup opened.
        const login = await prisma.user.findUniqueOrThrow({
            where: { email: "new@confirmation.test" },
        });
        const open = await prisma.invitation.create({
            data: {
                accountId,
                email: "old@confirmation.test",
                role: "read",
                tokenHash: "vitest-confirmation-hash",
                invitedBy: login.id,
                invitedByEmail: login.email,
                expiresAt: new Date(Date.now() + 86_400_000),
            },
        });

        const created = await app.inject({
            method: "POST",
            url: `/api/accounts/${accountId}/invitations`,
            headers: { cookie },
            payload: { email: "friend@confirmation.test", role: "read" },
        });
        const renewed = await app.inject({
            method: "POST",
            url: `/api/accounts/${accountId}/invitations/${open.id}/renew`,
            headers: { cookie },
        });

        for (const response of [created, renewed]) {
            expect(response.statusCode).toBe(403);
            expect(response.json().error).toBe(
                "Confirm your email address before inviting anyone.",
            );
        }
    });
});
