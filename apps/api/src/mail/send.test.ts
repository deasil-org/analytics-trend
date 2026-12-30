import { Html, Text } from "@react-email/components";
import { createElement } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createMailSender, type Mail } from "./send.ts";

// The transport itself is tested in packages/mailer. What is tested here is
// what this app gives it: its environment, its sender address and its logo.
const MAIL: Mail = {
    to: "bob@acme.test",
    subject: "Hello",
    text: "Body",
    kind: "invitation",
    locale: "en",
};

afterEach(() => {
    vi.restoreAllMocks();
});

async function fakeTransport() {
    const sendMail = vi.fn(async () => ({}));
    const nodemailer = (await import("nodemailer")).default;
    vi.spyOn(nodemailer, "createTransport").mockReturnValue({ sendMail } as never);
    return sendMail;
}

describe("createMailSender", () => {
    it("writes to the log and says so when no provider is set", async () => {
        const warn = vi.spyOn(console, "warn").mockImplementation(() => {});

        const delivery = await createMailSender({})(MAIL);

        expect(delivery).toBe("logged");
        expect(warn.mock.calls[0]![0]).toContain("to: bob@acme.test");
        expect(warn.mock.calls[0]![0]).toContain("SMTP_URL is not set");
    });

    // Privacy promise 1.6: the environment it was given decides, not the process's.
    it("in production, logs who and what, never the message and its link", async () => {
        const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
        const link = "https://analytics.example.org/reset/9f2c4e6a8b1d3f5a7c9e0b2d4f6a8c1e";

        await createMailSender({ NODE_ENV: "production" })({ ...MAIL, text: `Reset: ${link}` });

        const line = warn.mock.calls[0]![0] as string;
        expect(line).not.toContain(link);
        expect(line).toContain("reset-link");
    });

    it("sends from MAIL_FROM, or from AnalyticsTrend's own address without it", async () => {
        const sendMail = await fakeTransport();
        const url = "smtp://u:p@smtp.test:2525";

        await createMailSender({ SMTP_URL: url })(MAIL);
        await createMailSender({ SMTP_URL: url, MAIL_FROM: "Acme <hi@acme.test>" })(MAIL);

        const froms = sendMail.mock.calls.map((call) => (call as unknown[])[0] as { from: string });
        expect(froms.map((sent) => sent.from)).toEqual([
            "AnalyticsTrend <no-reply@analyticstrend.com>",
            "Acme <hi@acme.test>",
        ]);
    });

    it("sends the logo inside an HTML message, and nothing for text alone", async () => {
        const sendMail = await fakeTransport();
        const email = createElement(Html, { lang: "en" }, createElement(Text, null, "Hello"));
        const send = createMailSender({ SMTP_URL: "smtp://u:p@smtp.test:2525" });

        await send({ ...MAIL, email });
        await send(MAIL);

        const [designed, plain] = sendMail.mock.calls.map(
            (call) =>
                (call as unknown[])[0] as {
                    attachments?: {
                        cid: string;
                        contentType: string;
                        contentDisposition: string;
                        content: Buffer;
                    }[];
                },
        );
        expect(designed!.attachments).toEqual([
            expect.objectContaining({
                cid: "logo@analyticstrend",
                contentType: "image/png",
                contentDisposition: "inline",
            }),
        ]);
        expect(designed!.attachments![0]!.content.subarray(1, 4).toString()).toBe("PNG");
        expect(plain!.attachments).toBeUndefined();
    });
});
