import { render } from "@react-email/render";
import { createElement } from "react";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { prisma } from "../db.ts";
import { LIGHT } from "../mail/emails/parts.tsx";
import type { Mail } from "../mail/send.ts";
import { createPluginContexts } from "./context.ts";

// What the core hands a plug-in: its database, its mail, an account's admins
// and the removal of what an account collected.

const ACCOUNT = "vitest-plugin-context";
const DOMAIN = "@plugin-context.test";
// Outside the rollup's window, so rollup.test.ts never rewrites these rows.
const LONG_AGO = new Date("2020-01-15T00:00:00.000Z");
// A raw event within the 90 days kept, and outside the rollup's recomputed days: a
// rollup elsewhere in the suite prunes older raw events in every project.
const RAW_EVENT_AT = new Date(Date.now() - 30 * 86_400_000);

async function cleanup() {
    const ids = (
        await prisma.project.findMany({
            where: { account: { name: ACCOUNT } },
            select: { id: true },
        })
    ).map((p) => p.id);
    const where = { projectId: { in: ids } };
    await prisma.dailyEventCount.deleteMany({ where });
    await prisma.dailyDimension.deleteMany({ where });
    await prisma.dailyVisit.deleteMany({ where });
    await prisma.userDay.deleteMany({ where });
    await prisma.emailLog.deleteMany({ where: { to: { endsWith: DOMAIN } } });
    await prisma.account.deleteMany({ where: { name: ACCOUNT } });
    await prisma.user.deleteMany({ where: { email: { endsWith: DOMAIN } } });
}

const logged: object[] = [];
const sent: Mail[] = [];
const testLog = {
    info: () => undefined,
    warn: () => undefined,
    error: (details: object) => void logged.push(details),
    child: () => testLog,
};
const contexts = createPluginContexts({
    sendMail: async (mail) => {
        sent.push(mail);
        return "sent";
    },
    appUrl: "https://example.test",
    log: testLog as never,
});

beforeEach(async () => {
    sent.length = 0;
    await cleanup();
});
afterAll(async () => {
    await cleanup();
    await contexts.close();
    await prisma.$disconnect();
});

async function member(
    accountId: string,
    name: string,
    role: string,
    confirmed: boolean,
    locale = "en",
) {
    await prisma.user.create({
        data: {
            email: `${name}${DOMAIN}`,
            passwordHash: "hash",
            locale,
            emailConfirmedAt: confirmed ? new Date() : null,
            memberships: { create: { accountId, role } },
        },
    });
}

async function project(accountId: string, name: string, isDemo = false) {
    const created = await prisma.project.create({
        data: {
            name,
            kind: "web",
            writeKey: `wk_plugin_ctx_${name}_${accountId}`,
            accountId,
            isDemo,
        },
    });
    const projectId = created.id;
    await prisma.event.create({
        data: {
            projectId,
            name: "page_view",
            anonymousId: "anon-1",
            ts: RAW_EVENT_AT,
            client: "web",
            clientVersion: "0.1.0",
        },
    });
    await prisma.dailyEventCount.create({
        data: { projectId, day: LONG_AGO, name: "page_view", count: 1 },
    });
    await prisma.userDay.create({
        data: { projectId, anonymousId: "anon-1", day: LONG_AGO, firstSeen: true },
    });
    await prisma.dailyVisit.create({
        data: {
            projectId,
            day: LONG_AGO,
            dimension: "all",
            value: "",
            visits: 1,
            bounces: 1,
            seconds: 0n,
        },
    });
    await prisma.dailyDimension.create({
        data: {
            projectId,
            day: LONG_AGO,
            name: "page_view",
            dimension: "source",
            value: "(direct)",
            events: 1,
            visitors: 1,
        },
    });
    const goal = await prisma.goal.create({
        data: { projectId, name: "Signed up", kind: "event", eventName: "signup" },
    });
    await prisma.dailyGoal.create({
        data: {
            goalId: goal.id,
            projectId,
            day: LONG_AGO,
            dimension: "total",
            value: "",
            completions: 1,
            conversions: 1,
        },
    });
    await prisma.funnel.create({
        data: { projectId, name: "Path", goalIds: [goal.id], window: "1d" },
    });
    return projectId;
}

async function rows(projectId: string) {
    const where = { projectId };
    const counts = await Promise.all([
        prisma.event.count({ where }),
        prisma.dailyEventCount.count({ where }),
        prisma.dailyDimension.count({ where }),
        prisma.dailyGoal.count({ where }),
        prisma.dailyVisit.count({ where }),
        prisma.userDay.count({ where }),
    ]);
    return counts.reduce((sum, count) => sum + count, 0);
}

describe("an account's admins", () => {
    it("are the admins with a confirmed address, each in their language", async () => {
        const account = await prisma.account.create({ data: { name: ACCOUNT } });
        await member(account.id, "admin-fr", "admin", true, "fr");
        await member(account.id, "admin-unconfirmed", "admin", false);
        await member(account.id, "writer", "write", true);
        const admins = await contexts.contextFor("example").accountAdmins(account.id);
        expect(admins.map(({ email, locale }) => ({ email, locale }))).toEqual([
            { email: `admin-fr${DOMAIN}`, locale: "fr" },
        ]);
        expect(await contexts.contextFor("example").accountName(account.id)).toBe(ACCOUNT);
        expect(await contexts.contextFor("example").accountName("no-such-account")).toBeNull();
    });
});

describe("removing what an account collected", () => {
    it("removes events and totals, and keeps projects, keys, goals, funnels and the demo", async () => {
        const account = await prisma.account.create({ data: { name: ACCOUNT } });
        const real = await project(account.id, "real");
        const demo = await project(account.id, "demo", true);
        expect(await rows(real)).toBe(6);
        await contexts.contextFor("example").removeCollectedData(account.id);
        expect(await rows(real)).toBe(0);
        expect(await rows(demo)).toBe(6);
        expect(await prisma.project.count({ where: { id: real } })).toBe(1);
        expect(await prisma.goal.count({ where: { projectId: real } })).toBe(1);
        expect(await prisma.funnel.count({ where: { projectId: real } })).toBe(1);
    });
});

describe("mail", () => {
    it("is sent under the plug-in's own kind", async () => {
        await contexts.contextFor("example").sendMail({
            to: `a${DOMAIN}`,
            subject: "Hello",
            text: "Hi",
            locale: "en",
            kind: "notice",
        });
        expect(sent).toHaveLength(1);
        expect(sent[0]!.kind).toBe("plugin:example:notice");
    });

    it("can be framed in the core's layout", async () => {
        const { mailLayout } = contexts.contextFor("example");
        const html = await render(
            mailLayout({
                locale: "de",
                title: "Ein Titel",
                preview: "Vorschau",
                children: createElement("p", null, "Inhalt"),
            }),
        );
        expect(html).toContain('lang="de"');
        expect(html).toContain("Ein Titel");
        expect(html).toContain("Inhalt");
    });

    // A bare react-email button is an unstyled link: the body's paragraphs
    // and its button come from the core too, so a plug-in's email looks like
    // the core's own.
    it("writes its lines and its button in the core's style", async () => {
        const { mailLayout, mailParts } = contexts.contextFor("example");
        const { Paragraph, ActionButton } = mailParts;
        const html = await render(
            mailLayout({
                locale: "en",
                title: "A title",
                preview: "Preview",
                children: [
                    createElement(Paragraph, { key: "p", children: "A line." }),
                    createElement(ActionButton, {
                        key: "b",
                        href: "https://example.test/billing",
                        children: "Open Billing",
                    }),
                ],
            }),
        );
        expect(html).toMatch(/<p[^>]*class="at-text"[^>]*>A line\.<\/p>/);
        expect(html).toMatch(new RegExp(`class="at-button"[^>]*background-color:${LIGHT.accent}`));
        // The link written out beside the button, for a mail app that strips buttons.
        expect(html.split("https://example.test/billing").length).toBeGreaterThan(2);
    });
});

describe("the database", () => {
    it("is one pool, shared by every plug-in", async () => {
        const one = contexts.contextFor("one").pool;
        expect(contexts.contextFor("two").pool).toBe(one);
        const { rows: answer } = await one.query("select 1 as one");
        expect(answer).toEqual([{ one: 1 }]);
    });
});

describe("the demo accounts", () => {
    it("lists the accounts holding a demo project, and no other", async () => {
        const withDemo = await prisma.account.create({ data: { name: ACCOUNT } });
        const without = await prisma.account.create({ data: { name: ACCOUNT } });
        await prisma.project.create({
            data: {
                name: "demo",
                kind: "web",
                writeKey: `wk_plugin_ctx_demo_${withDemo.id}`,
                accountId: withDemo.id,
                isDemo: true,
            },
        });
        await prisma.project.create({
            data: {
                name: "real",
                kind: "web",
                writeKey: `wk_plugin_ctx_real_${without.id}`,
                accountId: without.id,
            },
        });
        const ids = await contexts.contextFor("example").demoAccountIds();
        expect(ids).toContain(withDemo.id);
        expect(ids).not.toContain(without.id);
        expect(ids).toEqual([...new Set(ids)].sort());
    });
});
