import { Writable } from "node:stream";
import { strToU8, zipSync } from "fflate";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { hashPassword } from "../accounts/auth.ts";
import { buildApp } from "../app.ts";
import { prisma } from "../db.ts";
import { injectSignIn } from "../two-factor/test-sign-in.ts";
import { listEveryProject } from "../test-utils/member-projects.ts";

// The import routes: an Admin of a website project
// connects a source, chooses what to import and starts it; any member sees
// the list; nothing about a credential ever leaves the server.

const DOMAIN = "@import-routes.test";
const ACCOUNT = "vitest-import-routes";
const PASSWORD = "a-long-enough-password";
const apps: ReturnType<typeof buildApp>[] = [];
const logged: string[] = [];
const env = { id: process.env.GOOGLE_CLIENT_ID, secret: process.env.GOOGLE_CLIENT_SECRET };

const json = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });

// Google and Fathom as the routes meet them.
const sourceFetch = (async (input: string | URL | Request, init?: RequestInit) => {
    const url = new URL(String(input));
    if (url.hostname === "oauth2.googleapis.com")
        return json({
            access_token: "google-access-secret",
            refresh_token: "google-refresh-secret",
            expires_in: 3600,
        });
    if (url.hostname === "analyticsadmin.googleapis.com") {
        return json({
            accountSummaries: [
                {
                    displayName: "Blog",
                    propertySummaries: [{ property: "properties/11", displayName: "Blog GA4" }],
                },
            ],
        });
    }
    if (url.hostname === "analyticsdata.googleapis.com")
        return json({
            rows: [
                { dimensionValues: [{ value: "blog.example" }], metricValues: [{ value: "5" }] },
            ],
            rowCount: 1,
        });
    if (url.hostname === "api.usefathom.com") {
        const token = new Headers(init?.headers).get("authorization");
        return token === "Bearer fathom-secret"
            ? json({ has_more: false, data: [{ id: "SITE", name: "Blog" }] })
            : json({}, 401);
    }
    throw new Error(`unexpected ${url}`);
}) as typeof fetch;

async function clean() {
    await prisma.user.deleteMany({ where: { email: { endsWith: DOMAIN } } });
    await prisma.account.deleteMany({ where: { name: { startsWith: ACCOUNT } } });
}

beforeAll(() => {
    process.env.GOOGLE_CLIENT_ID = "client-1";
    process.env.GOOGLE_CLIENT_SECRET = "secret-1";
});
beforeEach(clean);
afterAll(async () => {
    if (env.id === undefined) delete process.env.GOOGLE_CLIENT_ID;
    else process.env.GOOGLE_CLIENT_ID = env.id;
    if (env.secret === undefined) delete process.env.GOOGLE_CLIENT_SECRET;
    else process.env.GOOGLE_CLIENT_SECRET = env.secret;
    await clean();
    await Promise.all(apps.map((app) => app.close()));
    await prisma.$disconnect();
});

async function setUp() {
    const account = await prisma.account.create({ data: { name: ACCOUNT } });
    const project = await prisma.project.create({
        data: {
            name: "Site",
            kind: "web",
            writeKey: `wk_import_routes_${Date.now()}`,
            accountId: account.id,
        },
    });
    const extension = await prisma.project.create({
        data: {
            name: "Ext",
            kind: "extension",
            writeKey: `wk_import_routes_x_${Date.now()}`,
            accountId: account.id,
        },
    });
    for (const [who, role] of [
        ["admin", "admin"],
        ["reader", "read"],
    ] as const) {
        await prisma.user.create({
            data: {
                email: `${who}${DOMAIN}`,
                passwordHash: await hashPassword(PASSWORD),
                memberships: { create: { accountId: account.id, role } },
            },
        });
    }
    await listEveryProject(account.id);
    const run = vi.fn(async () => {});
    const logStream = new Writable({
        write(chunk, _encoding, done) {
            logged.push(String(chunk));
            done();
        },
    });
    const app = buildApp({ imports: { fetch: sourceFetch, run }, logStream });
    apps.push(app);
    const login = async (who: string) =>
        (
            await injectSignIn(app, {
                headers: { "content-type": "application/json" },
                payload: { email: `${who}${DOMAIN}`, password: PASSWORD },
            })
        ).headers["set-cookie"] as string;
    const admin = await login("admin");
    const reader = await login("reader");
    const call = (
        cookie: string,
        method: "GET" | "POST" | "DELETE",
        url: string,
        payload?: object,
    ) =>
        payload === undefined
            ? app.inject({ method, url, headers: { cookie } })
            : app.inject({
                  method,
                  url,
                  headers: { cookie, "content-type": "application/json" },
                  payload,
              });
    return { app, account, project, extension, admin, reader, call, run };
}

const plausibleZip = () =>
    zipSync({
        "imported_visitors_20240101_20240101.csv": strToU8(
            "date,visitors,pageviews,bounces,visits,visit_duration\n2024-01-01,10,30,4,12,600\n",
        ),
    });

describe("the list", () => {
    it("is for every member, and says whether Google is set up", async () => {
        const { project, reader, call } = await setUp();
        await prisma.historyImport.create({
            data: {
                projectId: project.id,
                source: "plausible",
                status: "done",
                firstDay: new Date("2024-01-01"),
                lastDay: new Date("2024-01-31"),
            },
        });
        const response = await call(reader, "GET", `/api/projects/${project.id}/imports`);
        expect(response.statusCode).toBe(200);
        expect(response.json()).toMatchObject({
            google: true,
            imports: [
                { source: "plausible", status: "done", from: "2024-01-01", to: "2024-01-31" },
            ],
        });
    });
});

describe("Google", () => {
    it("signs in with a state the callback must bring back, then lists properties and sites", async () => {
        const { project, admin, call } = await setUp();
        const started = await call(admin, "POST", `/api/projects/${project.id}/imports/google`, {});
        expect(started.statusCode).toBe(200);
        const url = new URL(started.json().url as string);
        expect(url.searchParams.get("redirect_uri")).toBe(
            "https://analyticstrend.com/import/google",
        );
        // The session is in its cookie: the web server hands the new one on.
        const signedIn = started.headers["set-cookie"] as string;

        const wrong = await call(signedIn, "POST", "/api/imports/google/callback", {
            code: "c",
            state: "other",
        });
        expect(wrong.statusCode).toBe(400);
        expect(wrong.json()).toMatchObject({ projectId: project.id });

        // A wrong state clears the waiting sign-in, so the right one starts again.
        const again = await call(
            admin,
            "POST",
            "/api/projects/" + project.id + "/imports/google",
            {},
        );
        const retry = new URL(again.json().url as string).searchParams.get("state")!;
        const back = await call(
            again.headers["set-cookie"] as string,
            "POST",
            "/api/imports/google/callback",
            { code: "c", state: retry },
        );
        expect(back.statusCode).toBe(200);
        const { importId } = back.json() as { importId: string };
        expect(back.json()).toMatchObject({ projectId: project.id });
        expect(
            await prisma.historyImport.findUniqueOrThrow({ where: { id: importId } }),
        ).toMatchObject({ source: "ga4", status: "connecting" });

        const properties = await call(
            admin,
            "GET",
            `/api/projects/${project.id}/imports/${importId}/properties`,
        );
        expect(properties.json()).toEqual({
            properties: [{ id: "11", name: "Blog GA4", account: "Blog" }],
        });
        const hostnames = await call(
            admin,
            "GET",
            `/api/projects/${project.id}/imports/${importId}/hostnames?property=11`,
        );
        expect(hostnames.json()).toEqual({ hostnames: ["blog.example"] });
    });

    it("a refusal at Google comes back as one", async () => {
        const { project, admin, call } = await setUp();
        const started = await call(admin, "POST", `/api/projects/${project.id}/imports/google`, {});
        const state = new URL(started.json().url as string).searchParams.get("state");
        const denied = await call(
            started.headers["set-cookie"] as string,
            "POST",
            "/api/imports/google/callback",
            { error: "access_denied", state },
        );
        expect(denied.statusCode).toBe(400);
        expect(denied.json()).toMatchObject({ projectId: project.id });
    });
});

describe("starting", () => {
    it("starts a connected import, refuses an overlap unless replacing, and runs it", async () => {
        const { project, admin, call, run } = await setUp();
        const { id } = (
            await call(admin, "POST", `/api/projects/${project.id}/imports/fathom`, {
                token: "fathom-secret",
            })
        ).json() as { id: string };
        const earlier = await prisma.historyImport.create({
            data: {
                projectId: project.id,
                source: "plausible",
                status: "done",
                firstDay: new Date("2023-01-01"),
                lastDay: new Date("2023-12-31"),
            },
        });

        const refused = await call(
            admin,
            "POST",
            `/api/projects/${project.id}/imports/${id}/start`,
            { siteId: "SITE", firstDay: "2023-06-01" },
        );
        expect(refused.statusCode).toBe(409);
        expect(refused.json()).toMatchObject({ overlaps: { id: earlier.id, source: "plausible" } });

        const started = await call(
            admin,
            "POST",
            `/api/projects/${project.id}/imports/${id}/start`,
            { siteId: "SITE", firstDay: "2023-06-01", replace: true },
        );
        expect(started.statusCode).toBe(200);
        expect(await prisma.historyImport.count({ where: { id: earlier.id } })).toBe(0);
        expect(await prisma.historyImport.findUniqueOrThrow({ where: { id } })).toMatchObject({
            status: "queued",
            externalId: "SITE",
            label: "Blog",
        });
        expect(run).toHaveBeenCalledWith(id);
    });

    it("refuses a site the token cannot read, and a bad first day", async () => {
        const { project, admin, call } = await setUp();
        const { id } = (
            await call(admin, "POST", `/api/projects/${project.id}/imports/fathom`, {
                token: "fathom-secret",
            })
        ).json() as { id: string };
        expect(
            (
                await call(admin, "POST", `/api/projects/${project.id}/imports/${id}/start`, {
                    siteId: "OTHER",
                })
            ).statusCode,
        ).toBe(400);
        expect(
            (
                await call(admin, "POST", `/api/projects/${project.id}/imports/${id}/start`, {
                    siteId: "SITE",
                    firstDay: "yesterday",
                })
            ).statusCode,
        ).toBe(400);
    });

    it("a Fathom token Fathom refuses is said so", async () => {
        const { project, admin, call } = await setUp();
        const refused = await call(admin, "POST", `/api/projects/${project.id}/imports/fathom`, {
            token: "wrong",
        });
        expect(refused.statusCode).toBe(400);
        expect(await prisma.historyImport.count({ where: { projectId: project.id } })).toBe(0);
    });
});

describe("Plausible", () => {
    it("takes the export, writes it and finishes it through the job", async () => {
        const { app, project, admin, run } = await setUp();
        const response = await app.inject({
            method: "POST",
            url: `/api/projects/${project.id}/imports/plausible`,
            headers: { cookie: admin, "content-type": "application/zip" },
            payload: Buffer.from(plausibleZip()),
        });
        expect(response.statusCode).toBe(200);
        const { id } = response.json() as { id: string };
        expect(await prisma.importedDay.count({ where: { importId: id } })).toBe(1);
        expect(await prisma.historyImport.findUniqueOrThrow({ where: { id } })).toMatchObject({
            status: "running",
            firstDay: new Date("2024-01-01T00:00:00Z"),
        });
        expect(run).toHaveBeenCalledWith(id);
    });

    it("refuses a file that is not Plausible's, and one over 50 MB", async () => {
        const { app, project, admin } = await setUp();
        const notOurs = await app.inject({
            method: "POST",
            url: `/api/projects/${project.id}/imports/plausible`,
            headers: { cookie: admin, "content-type": "application/zip" },
            payload: Buffer.from(zipSync({ "a.csv": strToU8("a\n1\n") })),
        });
        expect(notOurs.statusCode).toBe(400);
        const huge = await app.inject({
            method: "POST",
            url: `/api/projects/${project.id}/imports/plausible`,
            headers: { cookie: admin, "content-type": "application/zip" },
            payload: Buffer.alloc(50 * 1024 * 1024 + 1),
        });
        expect(huge.statusCode).toBe(413);
    });
});

describe("who and where", () => {
    it("only an Admin starts or deletes, and only on a website", async () => {
        const { project, extension, admin, reader, call } = await setUp();
        expect(
            (await call(reader, "POST", `/api/projects/${project.id}/imports/google`, {}))
                .statusCode,
        ).toBe(403);
        expect(
            (await call(admin, "POST", `/api/projects/${extension.id}/imports/google`, {}))
                .statusCode,
        ).toBe(400);
        const done = await prisma.historyImport.create({
            data: { projectId: project.id, source: "plausible", status: "done" },
        });
        expect(
            (await call(reader, "DELETE", `/api/projects/${project.id}/imports/${done.id}`))
                .statusCode,
        ).toBe(403);
        expect(
            (await call(admin, "DELETE", `/api/projects/${project.id}/imports/${done.id}`))
                .statusCode,
        ).toBe(204);
        expect(await prisma.historyImport.count({ where: { id: done.id } })).toBe(0);
    });

    it("holds at most 5 imports a project, and one running at a time", async () => {
        const { app, project, admin, call } = await setUp();
        await prisma.historyImport.create({
            data: { projectId: project.id, source: "ga4", status: "running" },
        });
        const busy = await app.inject({
            method: "POST",
            url: `/api/projects/${project.id}/imports/plausible`,
            headers: { cookie: admin, "content-type": "application/zip" },
            payload: Buffer.from(plausibleZip()),
        });
        expect(busy.statusCode).toBe(409);
        for (let i = 0; i < 4; i++)
            await prisma.historyImport.create({
                data: { projectId: project.id, source: "plausible", status: "done" },
            });
        expect(
            (
                await call(admin, "POST", `/api/projects/${project.id}/imports/fathom`, {
                    token: "fathom-secret",
                })
            ).statusCode,
        ).toBe(409);
    });

    it("never sends or logs a credential", async () => {
        const { project, admin, call } = await setUp();
        const { id, sites } = (
            await call(admin, "POST", `/api/projects/${project.id}/imports/fathom`, {
                token: "fathom-secret",
            })
        ).json() as { id: string; sites: unknown };
        expect(sites).toEqual([{ id: "SITE", name: "Blog" }]);
        const list = await call(admin, "GET", `/api/projects/${project.id}/imports`);
        const sealed = (
            await prisma.importCredential.findUniqueOrThrow({ where: { importId: id } })
        ).sealed;
        for (const text of [list.body, logged.join("\n")]) {
            expect(text).not.toContain("fathom-secret");
            expect(text).not.toContain(sealed);
            expect(text).not.toContain("google-refresh-secret");
        }
    });
});

describe("the review's findings", () => {
    it("Replace removes every import the new one overlaps", async () => {
        const { project, admin, call } = await setUp();
        const { id } = (
            await call(admin, "POST", `/api/projects/${project.id}/imports/fathom`, {
                token: "fathom-secret",
            })
        ).json() as { id: string };
        const first = await prisma.historyImport.create({
            data: {
                projectId: project.id,
                source: "ga4",
                status: "done",
                firstDay: new Date("2021-01-01"),
                lastDay: new Date("2022-12-31"),
            },
        });
        const second = await prisma.historyImport.create({
            data: {
                projectId: project.id,
                source: "plausible",
                status: "done",
                firstDay: new Date("2023-01-01"),
                lastDay: new Date("2023-12-31"),
            },
        });
        const started = await call(
            admin,
            "POST",
            `/api/projects/${project.id}/imports/${id}/start`,
            { siteId: "SITE", firstDay: "2020-06-01", replace: true },
        );
        expect(started.statusCode).toBe(200);
        expect(
            await prisma.historyImport.count({ where: { id: { in: [first.id, second.id] } } }),
        ).toBe(0);
    });

    it("an upload counts toward the hourly limit before the file is read", async () => {
        const { app, project, admin } = await setUp();
        const notOurs = () =>
            app.inject({
                method: "POST",
                url: `/api/projects/${project.id}/imports/plausible`,
                headers: { cookie: admin, "content-type": "application/zip" },
                payload: Buffer.from(zipSync({ "a.csv": strToU8("a\n1\n") })),
            });
        for (let i = 0; i < 10; i++) expect((await notOurs()).statusCode).toBe(400);
        expect((await notOurs()).statusCode).toBe(429);
    });
});
