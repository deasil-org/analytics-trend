import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { hashPassword } from "../accounts/auth.ts";
import { buildApp } from "../app.ts";
import { prisma } from "../db.ts";
import { checkInstall } from "../mcp/check-install.ts";
import { injectSignIn } from "../two-factor/test-sign-in.ts";
import { listEveryProject } from "../test-utils/member-projects.ts";
import { parseStorage, snippetMismatch } from "./storage.ts";

// A website project's Storage setting: off by default, nothing stored on
// visitors' devices; on keeps the random ID the web SDK stores.

const NOW = new Date("2026-12-17T12:00:00Z");
const DAYS_AGO = (days: number) => new Date(NOW.getTime() - days * 86_400_000);

describe("parseStorage", () => {
    it("takes true or false for a website", () => {
        expect(parseStorage("web", true)).toEqual({ ok: true, storage: true });
        expect(parseStorage("web", false)).toEqual({ ok: true, storage: false });
    });

    it("refuses anything but a boolean", () => {
        for (const input of ["on", "true", 1, null, undefined]) {
            expect(parseStorage("web", input)).toEqual({ ok: false, error: "storageInvalid" });
        }
    });

    it("an extension project has no storage setting", () => {
        for (const kind of ["extension", "app"]) {
            expect(parseStorage(kind, true)).toEqual({ ok: false, error: "storageKind" });
        }
    });
});

describe("snippetMismatch", () => {
    const off = { storage: false, storedIdSeenAt: null, missingIdSeenAt: null };
    const on = { ...off, storage: true };

    it("the install check warns about a snippet that still stores an ID", () => {
        expect(snippetMismatch({ ...off, storedIdSeenAt: DAYS_AGO(1) }, NOW)).toBe("stores-an-id");
        // Only within the last 7 days.
        expect(snippetMismatch({ ...off, storedIdSeenAt: DAYS_AGO(8) }, NOW)).toBeUndefined();
    });

    it("the install check warns about a snippet that stores nothing while storage is on", () => {
        expect(snippetMismatch({ ...on, missingIdSeenAt: DAYS_AGO(1) }, NOW)).toBe(
            "stores-nothing",
        );
        expect(
            snippetMismatch(
                { ...on, missingIdSeenAt: DAYS_AGO(1), storedIdSeenAt: DAYS_AGO(9) },
                NOW,
            ),
        ).toBe("stores-nothing");
    });

    it("the install check says nothing when both kinds arrive (a site that asks for consent)", () => {
        expect(
            snippetMismatch(
                { ...on, missingIdSeenAt: DAYS_AGO(1), storedIdSeenAt: DAYS_AGO(2) },
                NOW,
            ),
        ).toBeUndefined();
    });

    it("says nothing when the snippet matches the setting", () => {
        expect(snippetMismatch({ ...off, missingIdSeenAt: DAYS_AGO(0) }, NOW)).toBeUndefined();
        expect(snippetMismatch({ ...on, storedIdSeenAt: DAYS_AGO(0) }, NOW)).toBeUndefined();
        expect(snippetMismatch(off, NOW)).toBeUndefined();
    });
});

const PASSWORD = "a-long-enough-password";
const DOMAIN = "@storage-setting.test";
const apps: ReturnType<typeof buildApp>[] = [];

async function clean() {
    await prisma.user.deleteMany({ where: { email: { endsWith: DOMAIN } } });
    await prisma.account.deleteMany({ where: { name: { startsWith: "vitest-storage-setting" } } });
}
beforeEach(clean);
afterAll(async () => {
    await clean();
    await Promise.all(apps.map((app) => app.close()));
    await prisma.$disconnect();
});

async function setup(kind = "web") {
    const account = await prisma.account.create({ data: { name: "vitest-storage-setting" } });
    const project = await prisma.project.create({
        data: { name: "site", kind, writeKey: `wk_storage_${account.id}`, accountId: account.id },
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

function put(app: ReturnType<typeof buildApp>, id: string, cookie: string, storage: unknown) {
    return app.inject({
        method: "PUT",
        url: `/api/projects/${id}/storage`,
        headers: { cookie },
        payload: { storage },
    });
}

describe("the storage routes", () => {
    it("a Write member turns storage on, and a reader sees it", async () => {
        const { project, app, writer, reader } = await setup();
        const saved = await put(app, project.id, writer, true);
        expect(saved.statusCode).toBe(200);
        expect(saved.json()).toEqual({ storage: true });
        expect(
            (await prisma.project.findUniqueOrThrow({ where: { id: project.id } })).storage,
        ).toBe(true);

        const read = await app.inject({
            method: "GET",
            url: `/api/projects/${project.id}/storage`,
            headers: { cookie: reader },
        });
        expect(read.statusCode).toBe(200);
        expect(read.json()).toEqual({ storage: true });
    });

    it("a Read member cannot change it", async () => {
        const { project, app, reader } = await setup();
        const response = await put(app, project.id, reader, true);
        expect(response.statusCode).toBe(403);
        expect(
            (await prisma.project.findUniqueOrThrow({ where: { id: project.id } })).storage,
        ).toBe(false);
    });

    it("an extension project has no storage setting", async () => {
        const { project, app, writer } = await setup("extension");
        const response = await put(app, project.id, writer, true);
        expect(response.statusCode).toBe(400);
        expect(response.json().error).toMatch(/website/i);
    });

    it("says when the snippet and the setting disagree", async () => {
        const { project, app, reader } = await setup();
        await prisma.project.update({
            where: { id: project.id },
            data: { storedIdSeenAt: new Date() },
        });
        const read = await app.inject({
            method: "GET",
            url: `/api/projects/${project.id}/storage`,
            headers: { cookie: reader },
        });
        expect(read.json()).toEqual({ storage: false, snippet: "stores-an-id" });
    });
});

describe("check_install and the storage setting", () => {
    it("names a website snippet that disagrees with the setting", async () => {
        const { project } = await setup();
        await prisma.project.update({
            where: { id: project.id },
            data: { storedIdSeenAt: new Date() },
        });
        const result = await checkInstall({ id: project.id, kind: "web" }, 15, new Date());
        expect(result.snippet).toBe("stores-an-id");
    });

    it("says nothing about storage for an extension", async () => {
        const { project } = await setup("extension");
        const result = await checkInstall({ id: project.id, kind: "extension" }, 15, new Date());
        expect(result.snippet).toBeUndefined();
    });
});
