import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { hashPassword } from "../accounts/auth.ts";
import { buildApp } from "../app.ts";
import { prisma } from "../db.ts";
import { originWarning, parseList } from "./origins.ts";
import { injectSignIn } from "../two-factor/test-sign-in.ts";
import { listEveryProject } from "../test-utils/member-projects.ts";

// A project reads and sets who may send it events, and is warned when events
// arrive from more than one place, or are turned away.

const NOW = new Date("2026-10-06T12:00:00Z");
const seen = (origin: string, accepted: number, refused = 0, daysAgo = 1) => ({
    origin,
    accepted,
    refused,
    lastSeenAt: new Date(NOW.getTime() - daysAgo * 86_400_000),
});

// An App project has no origins list: its write key is its credential.
describe("an App project and origins", () => {
    it("refuses a list, but accepts saving an empty one", () => {
        expect(parseList("app", ["example.com"])).toEqual({ ok: false, error: "appAnyOrigin" });
        expect(parseList("app", [])).toEqual({ ok: true, allowedOrigins: [] });
    });

    it("is never warned about where its events come from", () => {
        const app = { kind: "app", allowedOrigins: [] as string[], allowAnyFirefoxSafari: false };
        expect(
            originWarning(app, [seen("(none)", 5), seen("tauri", 3), seen("a.test", 1)], NOW),
        ).toBeNull();
    });
});

describe("originWarning", () => {
    const web = { kind: "web", allowedOrigins: [] as string[], allowAnyFirefoxSafari: true };

    it("warns with no list when events came from two places this week", () => {
        expect(originWarning(web, [seen("b.test", 1), seen("a.test", 5)], NOW)).toEqual({
            kind: "unlisted",
            origins: ["a.test", "b.test"],
        });
    });

    it("does not count localhost, no origin, or per-install schemes", () => {
        expect(
            originWarning(
                web,
                [
                    seen("a.test", 5),
                    seen("localhost", 9),
                    seen("127.0.0.1", 1),
                    seen("[::1]", 1),
                    seen("(none)", 2),
                    seen("(other)", 3),
                    seen("moz-extension", 4),
                ],
                NOW,
            ),
        ).toBeNull();
    });

    it("ignores origins not seen this week", () => {
        expect(originWarning(web, [seen("a.test", 5), seen("b.test", 1, 0, 8)], NOW)).toBeNull();
    });

    it("with a list, warns about refusals this week", () => {
        expect(
            originWarning(
                { ...web, allowedOrigins: ["a.test"] },
                [seen("a.test", 5), seen("evil.test", 0, 40)],
                NOW,
            ),
        ).toEqual({
            kind: "refused",
            origins: ["evil.test"],
            refused: 40,
        });
        expect(
            originWarning({ ...web, allowedOrigins: ["a.test"] }, [seen("a.test", 5)], NOW),
        ).toBeNull();
    });
});

const PASSWORD = "a-long-enough-password";
const DOMAIN = "@origins.test";
const apps: ReturnType<typeof buildApp>[] = [];

async function clean() {
    await prisma.user.deleteMany({ where: { email: { endsWith: DOMAIN } } });
    await prisma.account.deleteMany({ where: { name: { startsWith: "vitest-origins" } } });
}
beforeEach(clean);
afterAll(async () => {
    await clean();
    await Promise.all(apps.map((app) => app.close()));
    await prisma.$disconnect();
});

async function setup(kind = "web") {
    const account = await prisma.account.create({ data: { name: "vitest-origins" } });
    const project = await prisma.project.create({
        data: { name: "site", kind, writeKey: `wk_origins_${account.id}`, accountId: account.id },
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

describe("the allowed domains routes", () => {
    it("return the list, the origins seen and the warning", async () => {
        const { project, app, reader } = await setup();
        await prisma.projectOrigin.createMany({
            data: [
                { projectId: project.id, origin: "a.test", accepted: 5 },
                { projectId: project.id, origin: "b.test", accepted: 1 },
            ],
        });
        const response = await app.inject({
            method: "GET",
            url: `/api/projects/${project.id}/origins`,
            headers: { cookie: reader },
        });
        expect(response.statusCode).toBe(200);
        const body = response.json();
        expect(body).toMatchObject({
            kind: "web",
            allowedOrigins: [],
            allowAnyFirefoxSafari: true,
            warning: { kind: "unlisted" },
        });
        expect(body.seen.find((row: { origin: string }) => row.origin === "a.test")).toMatchObject({
            accepted: 5,
            allowed: true,
            entry: "a.test",
        });
    });

    it("save a normalised, de-duplicated list for a writer", async () => {
        const { project, app, writer } = await setup();
        const response = await app.inject({
            method: "PUT",
            url: `/api/projects/${project.id}/origins`,
            headers: { cookie: writer },
            payload: {
                allowedOrigins: [" WWW.A.test ", "*.b.test", "www.a.test"],
                allowAnyFirefoxSafari: false,
            },
        });
        expect(response.statusCode).toBe(200);
        expect(await prisma.project.findUnique({ where: { id: project.id } })).toMatchObject({
            allowedOrigins: ["www.a.test", "*.b.test"],
            allowAnyFirefoxSafari: false,
        });
    });

    it("refuse an invalid entry, naming it, and more than 20", async () => {
        const { project, app, writer } = await setup();
        const url = `/api/projects/${project.id}/origins`;
        const bad = await app.inject({
            method: "PUT",
            url,
            headers: { cookie: writer },
            payload: { allowedOrigins: ["exa mple"], allowAnyFirefoxSafari: true },
        });
        const many = await app.inject({
            method: "PUT",
            url,
            headers: { cookie: writer },
            payload: {
                allowedOrigins: Array.from({ length: 21 }, (_, index) => `s${index}.test`),
                allowAnyFirefoxSafari: true,
            },
        });
        expect(bad.statusCode).toBe(400);
        expect(bad.json().error).toBe(
            "exa mple: Enter a domain such as example.com or *.example.com",
        );
        expect(many.statusCode).toBe(400);
        expect(many.json().error).toBe("At most 20 entries");
    });

    it("do not let a reader change them", async () => {
        const { project, app, reader } = await setup();
        const put = await app.inject({
            method: "PUT",
            url: `/api/projects/${project.id}/origins`,
            headers: { cookie: reader },
            payload: { allowedOrigins: ["a.test"], allowAnyFirefoxSafari: true },
        });
        const allow = await app.inject({
            method: "POST",
            url: `/api/projects/${project.id}/origins/allow`,
            headers: { cookie: reader },
            payload: { origin: "a.test" },
        });
        expect(put.statusCode).toBe(403);
        expect(allow.statusCode).toBe(403);
    });

    it("allow a seen origin by adding it, and refuse one that cannot be listed", async () => {
        const { project, app, writer } = await setup();
        const url = `/api/projects/${project.id}/origins/allow`;
        const added = await app.inject({
            method: "POST",
            url,
            headers: { cookie: writer },
            payload: { origin: "evil.test" },
        });
        const per = await app.inject({
            method: "POST",
            url,
            headers: { cookie: writer },
            payload: { origin: "moz-extension" },
        });
        expect(added.statusCode).toBe(200);
        expect(
            (await prisma.project.findUnique({ where: { id: project.id } }))?.allowedOrigins,
        ).toEqual(["evil.test"]);
        expect(per.statusCode).toBe(400);
        expect(per.json().error).toBe(
            "That origin cannot be listed; use the Firefox and Safari setting",
        );
    });

    it("refuse to allow past 20 entries", async () => {
        const { project, app, writer } = await setup();
        await prisma.project.update({
            where: { id: project.id },
            data: { allowedOrigins: Array.from({ length: 20 }, (_, index) => `s${index}.test`) },
        });
        const response = await app.inject({
            method: "POST",
            url: `/api/projects/${project.id}/origins/allow`,
            headers: { cookie: writer },
            payload: { origin: "x.test" },
        });
        expect(response.statusCode).toBe(400);
        expect(response.json().error).toBe("At most 20 entries");
    });
});
