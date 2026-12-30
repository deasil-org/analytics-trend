import { Html, Text } from "@react-email/components";
import { createElement } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createSmtpSender, sendQuietly, type Mail } from "../src/index.ts";

const MAIL: Mail = {
    to: "bob@acme.test",
    subject: "Hello",
    text: "Body",
    kind: "invitation",
    locale: "en",
};
const FROM = "A <a@x.test>";
const SMTP_URL = "smtp://u:p@smtp.test:2525";

afterEach(() => {
    vi.restoreAllMocks();
});

async function fakeTransport() {
    const sendMail = vi.fn(async () => ({}));
    const nodemailer = (await import("nodemailer")).default;
    vi.spyOn(nodemailer, "createTransport").mockReturnValue({ sendMail } as never);
    return sendMail;
}

describe("createSmtpSender", () => {
    it("writes to the log and says so when no provider is set", async () => {
        const warn = vi.spyOn(console, "warn").mockImplementation(() => {});

        const delivery = await createSmtpSender({ url: undefined, from: FROM })(MAIL);

        expect(delivery).toBe("logged");
        expect(warn.mock.calls[0]![0]).toContain("to: bob@acme.test");
    });

    // Privacy promise 1.6: credentials are never logged in the clear. In
    // production the log names the email, not its link; the operator mints a
    // link with the reset-link command instead.
    it("in production, logs who and what, never the message and its link", async () => {
        const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
        const link = "https://analytics.example.org/reset/9f2c4e6a8b1d3f5a7c9e0b2d4f6a8c1e";

        await createSmtpSender({ url: undefined, from: FROM, production: true })({
            ...MAIL,
            text: `Reset: ${link}`,
        });

        const line = warn.mock.calls[0]![0] as string;
        expect(line).toContain("to: bob@acme.test");
        expect(line).toContain("subject: Hello");
        expect(line).not.toContain(link);
        expect(line).not.toMatch(/[0-9a-f]{32}/);
        expect(line).toContain("not written here");
    });

    it("adds the caller's hints, and none of its own about how to configure mail", async () => {
        const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
        const hints = { unset: "Set X.", production: "Run Y." };

        await createSmtpSender({ url: undefined, from: FROM, production: true, hints })(MAIL);
        await createSmtpSender({ url: undefined, from: FROM })(MAIL);

        const [withHints, without] = warn.mock.calls.map((call) => call[0] as string);
        expect(withHints).toContain("Set X.");
        expect(withHints).toContain("Run Y.");
        expect(without).not.toMatch(/SMTP_URL|reset-link/);
    });

    it("returns ready false with no URL and true with one", async () => {
        expect(await createSmtpSender({ url: undefined, from: FROM }).ready!()).toBe(false);
        expect(await createSmtpSender({ url: SMTP_URL, from: FROM }).ready!()).toBe(true);
    });

    it("passes a message's headers to the transport, for one-click unsubscribe", async () => {
        const sendMail = await fakeTransport();
        const headers = {
            "List-Unsubscribe": "<https://app.test/unsubscribe/t>",
            "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
        };

        await createSmtpSender({ url: SMTP_URL, from: FROM })({ ...MAIL, headers });

        expect(sendMail).toHaveBeenCalledWith(expect.objectContaining({ headers }));
    });
});

describe("HTML", () => {
    const email = createElement(Html, { lang: "en" }, createElement(Text, null, "Hello in HTML"));
    const logo = {
        cid: "logo@x.test",
        filename: "logo.png",
        content: Buffer.from("\x89PNG-bytes", "latin1"),
        contentType: "image/png",
    };

    it("sends the text, the rendered HTML and the inline images it was given", async () => {
        const sendMail = await fakeTransport();

        await createSmtpSender({ url: SMTP_URL, from: FROM, inline: [logo] })({ ...MAIL, email });

        const sent = (sendMail.mock.calls[0] as unknown[])[0] as {
            from: string;
            text: string;
            html: string;
            attachments: Record<string, unknown>[];
        };
        expect(sent.from).toBe(FROM);
        expect(sent.text).toBe("Body");
        expect(sent.html).toContain("Hello in HTML");
        expect(sent.attachments).toEqual([{ ...logo, contentDisposition: "inline" }]);
    });

    it("attaches the inline images it was given, and none of its own", async () => {
        const sendMail = await fakeTransport();

        await createSmtpSender({ url: SMTP_URL, from: FROM, inline: [] })({ ...MAIL, email });

        const sent = (sendMail.mock.calls[0] as unknown[])[0] as Record<string, unknown>;
        expect(sent.html).toContain("Hello in HTML");
        expect(sent.attachments).toBeUndefined();
    });

    it("sends a message without a template as text alone", async () => {
        const sendMail = await fakeTransport();

        await createSmtpSender({ url: SMTP_URL, from: FROM, inline: [logo] })(MAIL);

        const sent = (sendMail.mock.calls[0] as unknown[])[0] as Record<string, unknown>;
        expect(sent.html).toBeUndefined();
        expect(sent.attachments).toBeUndefined();
    });

    it("logs only the text when no provider is set", async () => {
        const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
        await createSmtpSender({ url: undefined, from: FROM })({ ...MAIL, email });
        const logged = String(warn.mock.calls[0]![0]);
        expect(logged).toContain("Body");
        expect(logged).not.toContain("<html");
        expect(logged).not.toContain("Hello in HTML");
    });

    // A template bug must never stop a password reset: the text still goes.
    it("sends the text alone, and says why in the log, when a template fails to render", async () => {
        const sendMail = await fakeTransport();
        const error = vi.spyOn(console, "error").mockImplementation(() => {});
        function Broken(): never {
            throw new Error("template bug");
        }

        const delivery = await createSmtpSender({ url: SMTP_URL, from: FROM, inline: [logo] })({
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

describe("sendQuietly", () => {
    const log = { error: vi.fn() };

    it("is true only when a provider took the message", async () => {
        expect(await sendQuietly(async () => "sent", MAIL, log)).toBe(true);
        expect(await sendQuietly(async () => "logged", MAIL, log)).toBe(false);
    });

    it("is false for suppressed", async () => {
        expect(await sendQuietly(async () => "suppressed", MAIL, log)).toBe(false);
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
