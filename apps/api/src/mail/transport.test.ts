import type { MailSender } from "@analytics-trend/mailer";
import { describe, expect, it, vi } from "vitest";
import type { ApiPluginEntry, MailTransportInput } from "../plugins/types.ts";
import { chooseMailTransport, commandMail } from "./transport.ts";

// Which transport carries the core's mail: the SMTP sender unless exactly one
// plug-in replaces it.

const MAIL = {
    to: "bob@acme.test",
    subject: "Hello",
    text: "Body",
    kind: "invitation" as const,
    locale: "en",
};

const log = { info: vi.fn(), error: vi.fn() };
const pool = () => {
    throw new Error("no pool needed");
};

function entry(
    name: string,
    mailTransport?: (input: MailTransportInput) => Promise<MailSender<string>>,
): ApiPluginEntry {
    return { name, create: () => ({}), mailTransport };
}

function choose(entries: ApiPluginEntry[], env: NodeJS.ProcessEnv = {}) {
    return chooseMailTransport({
        entries,
        log,
        production: false,
        appUrl: "https://app.example",
        pool: pool as never,
        env,
    });
}

describe("chooseMailTransport", () => {
    it("uses the SMTP sender when no plug-in replaces it", async () => {
        const sender = choose([entry("plain")]);

        expect(await sender.ready?.()).toBe(false);
        vi.spyOn(console, "warn").mockImplementation(() => {});
        expect(await sender(MAIL)).toBe("logged");
    });

    it("uses the one plug-in's transport, created once for many sends", async () => {
        const send: MailSender<string> = vi.fn(async () => "sent" as const);
        const mailTransport = vi.fn(async () => send);
        const sender = choose([entry("custom", mailTransport)]);

        await Promise.all([sender(MAIL), sender(MAIL)]);
        await sender(MAIL);

        expect(mailTransport).toHaveBeenCalledTimes(1);
        expect(send).toHaveBeenCalledTimes(3);
    });

    it("asks for the transport on the first ready() too, and reads an absent ready as true", async () => {
        const mailTransport = vi.fn(
            async () => (async () => "sent" as const) as MailSender<string>,
        );
        const sender = choose([entry("custom", mailTransport)]);

        expect(await sender.ready?.()).toBe(true);
        expect(mailTransport).toHaveBeenCalledTimes(1);
    });

    it("delegates ready() to the plug-in's transport", async () => {
        const send: MailSender<string> = Object.assign(async () => "sent" as const, {
            ready: async () => false,
        });
        const sender = choose([entry("custom", async () => send)]);

        expect(await sender.ready?.()).toBe(false);
    });

    it("passes the SMTP sender as base, and the app's own settings", async () => {
        let seen: MailTransportInput | undefined;
        const sender = choose([
            entry("custom", async (input) => {
                seen = input;
                return async (mail) => input.base(mail);
            }),
        ]);
        vi.spyOn(console, "warn").mockImplementation(() => {});

        expect(await sender(MAIL)).toBe("logged");
        expect(seen?.production).toBe(false);
        expect(seen?.appUrl).toBe("https://app.example");
        expect(await seen?.base.ready?.()).toBe(false);
    });

    it("creates no pool until a plug-in asks for its transport", async () => {
        const made = vi.fn(pool);
        const sender = chooseMailTransport({
            entries: [entry("plain")],
            log,
            production: false,
            appUrl: "https://app.example",
            pool: made as never,
            env: {},
        });
        vi.spyOn(console, "warn").mockImplementation(() => {});
        await sender(MAIL);

        expect(made).not.toHaveBeenCalled();
    });

    it("refuses two plug-ins that replace it, naming both", () => {
        const send = async () => async () => "sent" as const;
        expect(() => choose([entry("a", send), entry("b", send)])).toThrow(
            "Two plug-ins replace the mail transport: a, b.",
        );
    });

    it("falls back to SMTP and logs when the plug-in's transport fails to start", async () => {
        vi.spyOn(console, "warn").mockImplementation(() => {});
        log.error.mockClear();
        const sender = choose([
            entry("broken", async () => {
                throw new Error("no credentials");
            }),
        ]);

        expect(await sender(MAIL)).toBe("logged");
        expect(await sender.ready?.()).toBe(false);
        expect(log.error).toHaveBeenCalledWith(
            expect.objectContaining({ plugin: "broken" }),
            expect.stringContaining("mail transport"),
        );
    });
});

describe("a transport that throws before returning a promise", () => {
    it("falls back to SMTP and logs the plug-in's name", async () => {
        vi.spyOn(console, "warn").mockImplementation(() => {});
        log.error.mockClear();
        const sender = choose([
            entry("sync", (() => {
                throw new Error("x");
            }) as never),
        ]);

        expect(await sender(MAIL)).toBe("logged");
        expect(await sender.ready?.()).toBe(false);
        expect(log.error).toHaveBeenCalledWith(
            expect.objectContaining({ plugin: "sync" }),
            expect.stringContaining("mail transport"),
        );
    });
});

describe("commandMail", () => {
    it("is not ready with no plug-in and no SMTP_URL, the case a command refuses", async () => {
        const mail = commandMail({ entries: [], env: {} });

        expect(await mail.sendMail.ready?.()).toBe(false);
        await mail.close();
    });

    it("is ready when a plug-in's transport is, with SMTP_URL unset", async () => {
        const send: MailSender<string> = Object.assign(async () => "sent" as const, {
            ready: async () => true,
        });
        const mail = commandMail({
            entries: [entry("custom", async () => send)],
            env: {},
        });

        expect(await mail.sendMail.ready?.()).toBe(true);
        await mail.close();
    });
});
