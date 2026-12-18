import { render } from "@react-email/render";
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import { prisma } from "../db.ts";
import { translator } from "../i18n/locale.ts";
import { recordingSender } from "../mail/record.ts";
import type { Mail, MailSender } from "../mail/send.ts";
import { docsOrigin } from "../mcp/search-docs.ts";
import { STORAGE_NOTICE, sendStorageNotice, storageNoticeRecipients } from "./storage-notice.ts";

// One email, once, to the Admins of every account with a website project,
// saying that visitors are now counted with nothing stored, and where to read
// when to turn Storage on. A notice about the service, so no unsubscribe.

const DOMAIN = "@storage-notice.test";
const ACCOUNT = "vitest-storage-notice";
const APP_URL = "https://app.test";
const NOW = new Date("2026-12-18T15:00:00Z");
const log = { error: vi.fn() };

async function clean() {
    await prisma.emailLog.deleteMany({ where: { to: { endsWith: DOMAIN } } });
    await prisma.user.deleteMany({ where: { email: { endsWith: DOMAIN } } });
    await prisma.account.deleteMany({ where: { name: { startsWith: ACCOUNT } } });
}
beforeEach(clean);
afterAll(async () => {
    await clean();
    await prisma.$disconnect();
});

let sequence = 0;
async function account(projects: { kind: "web" | "extension"; isDemo?: boolean }[]) {
    const made = await prisma.account.create({ data: { name: `${ACCOUNT}-${++sequence}` } });
    for (const [index, project] of projects.entries())
        await prisma.project.create({
            data: {
                name: `Project ${index}`,
                kind: project.kind,
                isDemo: project.isDemo ?? false,
                writeKey: `wk_storage_notice_${made.id}_${index}`,
                accountId: made.id,
            },
        });
    return made;
}

async function member(
    accountId: string,
    name: string,
    role: "admin" | "write" | "read",
    options: { confirmed?: boolean; locale?: string } = {},
) {
    return prisma.user.create({
        data: {
            email: `${name}-${sequence}${DOMAIN}`,
            passwordHash: "x",
            locale: options.locale ?? "en",
            emailConfirmedAt: options.confirmed === false ? null : new Date("2026-09-01T00:00:00Z"),
            memberships: { create: { accountId, role } },
        },
    });
}

// The usual case: one website account, with an English and a French Admin and a Read member.
async function website() {
    const site = await account([{ kind: "web" }, { kind: "extension" }]);
    const en = await member(site.id, "admin-en", "admin");
    const fr = await member(site.id, "admin-fr", "admin", { locale: "fr" });
    await member(site.id, "reader", "read");
    return { site, en, fr };
}

function mailbox(fail: (mail: Mail) => boolean = () => false) {
    const sent: Mail[] = [];
    const sendMail = vi.fn<MailSender>(async (mail) => {
        if (fail(mail)) throw new Error("SMTP said no");
        sent.push(mail);
        return "sent";
    });
    return { sent, sendMail };
}

describe("storageNoticeRecipients", () => {
    it("only Admins of accounts with a website project get the notice", async () => {
        const { site, en, fr } = await website();
        const extensionOnly = await account([{ kind: "extension" }]);
        await member(extensionOnly.id, "extension-admin", "admin");
        const demo = await account([{ kind: "web", isDemo: true }]);
        await member(demo.id, "demo-admin", "admin");

        const people = await storageNoticeRecipients({
            accountIds: [site.id, extensionOnly.id, demo.id],
        });

        expect(people.map((person) => person.email).sort()).toEqual([en.email, fr.email].sort());
        expect(people.find((person) => person.userId === fr.id)).toMatchObject({
            accountId: site.id,
            accountName: site.name,
            locale: "fr",
        });
    });

    it("an unconfirmed email gets no notice", async () => {
        const site = await account([{ kind: "web" }]);
        await member(site.id, "unconfirmed", "admin", { confirmed: false });

        expect(await storageNoticeRecipients({ accountIds: [site.id] })).toEqual([]);
    });
});

describe("sendStorageNotice", () => {
    it("a dry run sends nothing and returns counts by language", async () => {
        const { site } = await website();
        const { sendMail } = mailbox();

        const result = await sendStorageNotice({
            send: false,
            sendMail,
            now: NOW,
            appUrl: APP_URL,
            log,
            accountIds: [site.id],
        });

        expect(result).toEqual({ byLocale: { en: 1, fr: 1 }, sent: 0, failed: 0 });
        expect(sendMail).not.toHaveBeenCalled();
        expect(await prisma.noticeSent.count({ where: { accountId: site.id } })).toBe(0);
    });

    it("the notice is sent once", async () => {
        const { site } = await website();
        const { sent, sendMail } = mailbox();
        const run = () =>
            sendStorageNotice({
                send: true,
                sendMail,
                now: NOW,
                appUrl: APP_URL,
                log,
                accountIds: [site.id],
            });

        expect(await run()).toMatchObject({ sent: 2, failed: 0 });
        expect(await run()).toEqual({ byLocale: {}, sent: 0, failed: 0 });
        expect(sent).toHaveLength(2);
        expect(
            await prisma.noticeSent.count({
                where: { notice: STORAGE_NOTICE, accountId: site.id },
            }),
        ).toBe(2);
    });

    it("a failed send is tried again next run", async () => {
        const { site, fr } = await website();
        const failing = mailbox((mail) => mail.to === fr.email);

        expect(
            await sendStorageNotice({
                send: true,
                sendMail: recordingSender(failing.sendMail, log),
                now: NOW,
                appUrl: APP_URL,
                log,
                accountIds: [site.id],
            }),
        ).toMatchObject({ sent: 1, failed: 1 });
        expect(
            await prisma.noticeSent.findMany({
                where: { userId: fr.id },
                select: { userId: true },
            }),
        ).toEqual([]);
        // Recorded as every email is, under its own kind.
        expect(
            await prisma.emailLog.findMany({
                where: { to: fr.email },
                select: { kind: true, outcome: true },
            }),
        ).toEqual([{ kind: "storage-notice", outcome: "failed" }]);

        const working = mailbox();
        expect(
            await sendStorageNotice({
                send: true,
                sendMail: working.sendMail,
                now: NOW,
                appUrl: APP_URL,
                log,
                accountIds: [site.id],
            }),
        ).toMatchObject({ sent: 1, failed: 0 });
        expect(working.sent.map((mail) => mail.to)).toEqual([fr.email]);
    });

    it("the notice is in the recipient's language, and links only to the storage page", async () => {
        const { site, fr } = await website();
        const { sent, sendMail } = mailbox();
        await sendStorageNotice({
            send: true,
            sendMail,
            now: NOW,
            appUrl: APP_URL,
            log,
            accountIds: [site.id],
        });

        const mail = sent.find((each) => each.to === fr.email);
        expect(mail).toMatchObject({ kind: "storage-notice", locale: "fr" });
        expect(mail?.subject).toBe(translator("fr", "mail")("storageNotice.subject"));
        expect(mail?.headers?.["List-Unsubscribe"]).toBeUndefined();

        const page = `${docsOrigin(APP_URL)}/docs/fr/guide/storage`;
        expect(mail?.text.match(/https?:\/\/\S+/g)).toEqual([page]);
        expect(mail?.text).toContain(site.name);
        expect(mail?.text).toContain("18 décembre 2026");

        const html = await render(mail!.email!);
        const links = [...html.matchAll(/href="([^"]+)"/g)].map((match) => match[1]);
        expect(links).toContain(page);
        // The frame's own link, to who sent it, and the storage page: nothing else.
        expect(links.filter((link) => link !== page).every((link) => !link.includes("/docs"))).toBe(
            true,
        );
    });

    it("deleting the login removes what it was sent", async () => {
        const { site, en } = await website();
        await sendStorageNotice({
            send: true,
            sendMail: mailbox().sendMail,
            now: NOW,
            appUrl: APP_URL,
            log,
            accountIds: [site.id],
        });
        await prisma.user.delete({ where: { id: en.id } });

        expect(await prisma.noticeSent.count({ where: { userId: en.id } })).toBe(0);
    });
});
