import { Html, Text } from "@react-email/components";
import { createElement } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createMailSender, sendQuietly, type Mail } from "./send.ts";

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

describe("createMailSender", () => {
    it("writes to the log and says so when no provider is set", async () => {
        const warn = vi.spyOn(console, "warn").mockImplementation(() => {});

        const delivery = await createMailSender({})(MAIL);

        expect(delivery).toBe("logged");
        expect(warn.mock.calls[0]![0]).toContain("to: bob@acme.test");
    });

    // Privacy promise 1.6: credentials are never logged in the clear. In
    // production the log names the email, not its link; the operator mints a
    // link with the reset-link command instead.
    it("in production, logs who and what, never the message and its link", async () => {
        const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
        const link = "https://analytics.example.org/reset/9f2c4e6a8b1d3f5a7c9e0b2d4f6a8c1e";

        await createMailSender({ NODE_ENV: "production" })({ ...MAIL, text: `Reset: ${link}` });

        const line = warn.mock.calls[0]![0] as string;
        expect(line).toContain("to: bob@acme.test");
        expect(line).toContain("subject: Hello");
        expect(line).not.toContain(link);
        expect(line).not.toMatch(/[0-9a-f]{32}/);
        expect(line).toContain("reset-link");
    });
});

describe("sendQuietly", () => {
    const log = { error: vi.fn() };

    it("is true only when a provider took the message", async () => {
        expect(await sendQuietly(async () => "sent", MAIL, log)).toBe(true);
        expect(await sendQuietly(async () => "logged", MAIL, log)).toBe(false);
    });

    it("logs a failure and resolves false rather than throwing", async () => {
        const failure = new Error("connection refused");

        const result = await sendQuietly(async () => Promise.reject(failure), MAIL, log);

        expect(result).toBe(false);
        expect(log.error).toHaveBeenCalledWith(
            { err: failure, to: "bob@acme.test" },
            "email not sent: Hello",
        );
    });
});

describe("headers", () => {
    it("passes a message's headers to the transport, for one-click unsubscribe", async () => {
        const sendMail = vi.fn(async () => ({}));
        const nodemailer = (await import("nodemailer")).default;
        vi.spyOn(nodemailer, "createTransport").mockReturnValue({ sendMail } as never);
        const headers = {
            "List-Unsubscribe": "<https://app.test/unsubscribe/t>",
            "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
        };

        await createMailSender({ SMTP_URL: "smtp://u:p@smtp.test:2525" })({ ...MAIL, headers });

        expect(sendMail).toHaveBeenCalledWith(expect.objectContaining({ headers }));
    });
});

describe("HTML", () => {
    const email = createElement(Html, { lang: "en" }, createElement(Text, null, "Hello in HTML"));

    it("sends the text, the rendered HTML and the logo inside the message", async () => {
        const sendMail = vi.fn(async () => ({}));
        const nodemailer = (await import("nodemailer")).default;
        vi.spyOn(nodemailer, "createTransport").mockReturnValue({ sendMail } as never);

        await createMailSender({ SMTP_URL: "smtp://u:p@smtp.test:2525" })({ ...MAIL, email });

        const sent = (sendMail.mock.calls[0] as unknown[])[0] as {
            text: string;
            html: string;
            attachments: {
                cid: string;
                contentType: string;
                contentDisposition: string;
                content: Buffer;
            }[];
        };
        expect(sent.text).toBe("Body");
        expect(sent.html).toContain("Hello in HTML");
        expect(sent.attachments).toEqual([
            expect.objectContaining({
                cid: "logo@analyticstrend",
                contentType: "image/png",
                contentDisposition: "inline",
            }),
        ]);
        expect(sent.attachments[0]!.content.subarray(1, 4).toString()).toBe("PNG");
    });

    it("sends a message without a template as text alone", async () => {
        const sendMail = vi.fn(async () => ({}));
        const nodemailer = (await import("nodemailer")).default;
        vi.spyOn(nodemailer, "createTransport").mockReturnValue({ sendMail } as never);

        await createMailSender({ SMTP_URL: "smtp://u:p@smtp.test:2525" })(MAIL);

        const sent = (sendMail.mock.calls[0] as unknown[])[0] as Record<string, unknown>;
        expect(sent.html).toBeUndefined();
        expect(sent.attachments).toBeUndefined();
    });

    it("logs only the text when no provider is set", async () => {
        const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
        await createMailSender({})({ ...MAIL, email });
        const logged = String(warn.mock.calls[0]![0]);
        expect(logged).toContain("Body");
        expect(logged).not.toContain("<html");
        expect(logged).not.toContain("Hello in HTML");
    });
});

describe("a template that fails to render", () => {
    // A template bug must never stop a password reset: the text still goes.
    it("sends the text alone, and says why in the log", async () => {
        const sendMail = vi.fn(async () => ({}));
        const nodemailer = (await import("nodemailer")).default;
        vi.spyOn(nodemailer, "createTransport").mockReturnValue({ sendMail } as never);
        const error = vi.spyOn(console, "error").mockImplementation(() => {});
        function Broken(): never {
            throw new Error("template bug");
        }

        const delivery = await createMailSender({ SMTP_URL: "smtp://u:p@smtp.test:2525" })({
            ...MAIL,
            email: createElement(Broken),
        });

        expect(delivery).toBe("sent");
        const sent = (sendMail.mock.calls[0] as unknown[])[0] as Record<string, unknown>;
        expect(sent.text).toBe("Body");
        expect(sent.html).toBeUndefined();
        expect(sent.attachments).toBeUndefined();
        expect(String(error.mock.calls[0]![0])).toContain("Hello");
    });
});
