import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { hashPassword } from "../accounts/auth.ts";
import { buildApp } from "../app.ts";
import { prisma } from "../db.ts";
import { injectSignIn } from "../two-factor/test-sign-in.ts";
import { MAX_UNINSTALL_PAGE_LENGTH, parseUninstallPage } from "./uninstall-page.ts";
import { listEveryProject } from "../test-utils/member-projects.ts";

// An extension project may name a page the browser opens after an uninstall.

const PAGE = "https://deasil.space/extensions/audio-mixer?utm_campaign=uninstall#feedback";

describe("parseUninstallPage", () => {
    it("keeps an https address exactly as given, fragment and all", () => {
        expect(parseUninstallPage("extension", ` ${PAGE} `)).toEqual({
            ok: true,
            uninstallPage: PAGE,
        });
    });

    // The browser follows Location as written, so what is saved is what the
    // check read: an address missing a slash, a non-Latin host or path would
    // otherwise pass and then break the redirect.
    it("saves the address as the browser will read it", () => {
        const cases: [string, string][] = [
            ["https:/deasil.space/x", "https://deasil.space/x"],
            ["https:deasil.space/x", "https://deasil.space/x"],
            ["https://пример.рф/", "https://xn--e1afmkfd.xn--p1ai/"],
            ["https://a.test/désinstallation", "https://a.test/d%C3%A9sinstallation"],
            ["https://a.test/x\r\ny", "https://a.test/xy"],
        ];
        for (const [input, saved] of cases) {
            expect(parseUninstallPage("extension", input)).toEqual({
                ok: true,
                uninstallPage: saved,
            });
        }
    });

    it("clears the page for an empty value", () => {
        for (const input of ["", "   ", null, undefined]) {
            expect(parseUninstallPage("extension", input)).toEqual({
                ok: true,
                uninstallPage: null,
            });
        }
    });

    it("refuses anything but a plain https address", () => {
        const tooLong = `https://example.com/${"a".repeat(MAX_UNINSTALL_PAGE_LENGTH)}`;
        for (const input of [
            "http://example.com",
            "javascript:alert(1)",
            "https://user:pw@example.com",
            "not a url",
            tooLong,
            42,
        ]) {
            expect(parseUninstallPage("extension", input)).toEqual({
                ok: false,
                error: "uninstallPageInvalid",
            });
        }
    });

    it("is for extensions only, though clearing is always allowed", () => {
        for (const kind of ["web", "app"]) {
            expect(parseUninstallPage(kind, PAGE)).toEqual({
                ok: false,
                error: "uninstallPageKind",
            });
            expect(parseUninstallPage(kind, null)).toEqual({ ok: true, uninstallPage: null });
        }
    });
});

const PASSWORD = "a-long-enough-password";
const DOMAIN = "@uninstall-page.test";
const apps: ReturnType<typeof buildApp>[] = [];

async function clean() {
    await prisma.user.deleteMany({ where: { email: { endsWith: DOMAIN } } });
    await prisma.account.deleteMany({ where: { name: { startsWith: "vitest-uninstall-page" } } });
}
beforeEach(clean);
afterAll(async () => {
    await clean();
    await Promise.all(apps.map((app) => app.close()));
    await prisma.$disconnect();
});

async function setup(kind = "extension") {
    const account = await prisma.account.create({ data: { name: "vitest-uninstall-page" } });
    const project = await prisma.project.create({
        data: { name: "ext", kind, writeKey: `wk_upage_${account.id}`, accountId: account.id },
    });
    for (const role of ["write", "read"]) {
        await prisma.user.create({
            data: {
                email: `${role}${DOMAIN}`,
                passwordHash: await hashPassword(PASSWORD),
                memberships: { create: { accountId: account.id, role } },
            },
        });
    }
    await listEveryProject(account.id);
    const app = buildApp();
    apps.push(app);
    const signIn = async (role: string) =>
        (await injectSignIn(app, { payload: { email: `${role}${DOMAIN}`, password: PASSWORD } }))
            .headers["set-cookie"] as string;
    return { project, app, writer: await signIn("write"), reader: await signIn("read") };
}

describe("the uninstall page routes", () => {
    it("save the page for a writer, and show it to a reader", async () => {
        const { project, app, writer, reader } = await setup();
        const saved = await app.inject({
            method: "PUT",
            url: `/api/projects/${project.id}/uninstall-page`,
            headers: { cookie: writer },
            payload: { uninstallPage: PAGE },
        });
        expect(saved.statusCode).toBe(200);
        expect(saved.json()).toEqual({ uninstallPage: PAGE });

        const read = await app.inject({
            method: "GET",
            url: `/api/projects/${project.id}/uninstall-page`,
            headers: { cookie: reader },
        });
        expect(read.statusCode).toBe(200);
        expect(read.json()).toEqual({ uninstallPage: PAGE });
    });

    it("refuse a reader's change", async () => {
        const { project, app, reader } = await setup();
        const response = await app.inject({
            method: "PUT",
            url: `/api/projects/${project.id}/uninstall-page`,
            headers: { cookie: reader },
            payload: { uninstallPage: PAGE },
        });
        expect(response.statusCode).toBe(403);
        expect(
            (await prisma.project.findUniqueOrThrow({ where: { id: project.id } })).uninstallPage,
        ).toBeNull();
    });

    it("refuse an address that isn't https, saying why", async () => {
        const { project, app, writer } = await setup();
        const response = await app.inject({
            method: "PUT",
            url: `/api/projects/${project.id}/uninstall-page`,
            headers: { cookie: writer },
            payload: { uninstallPage: "http://example.com" },
        });
        expect(response.statusCode).toBe(400);
        expect(response.json().error).toMatch(/https/);
    });

    it("refuse a page for a website", async () => {
        const { project, app, writer } = await setup("web");
        const response = await app.inject({
            method: "PUT",
            url: `/api/projects/${project.id}/uninstall-page`,
            headers: { cookie: writer },
            payload: { uninstallPage: PAGE },
        });
        expect(response.statusCode).toBe(400);
    });
});
