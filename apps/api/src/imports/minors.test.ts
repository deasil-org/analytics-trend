import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { hashPassword } from "../accounts/auth.ts";
import { getBreakdownRows, getVisitorSeries } from "../analytics/breakdown.ts";
import { getSourcesReport } from "../analytics/queries.ts";
import { parseScope } from "../analytics/scope.ts";
import { buildApp } from "../app.ts";
import { prisma } from "../db.ts";
import type { Mail } from "../mail/send.ts";
import { injectSignIn } from "../two-factor/test-sign-in.ts";
import { sealSecret } from "../two-factor/crypto.ts";
import { importedGoal } from "./goals.ts";
import { runImport, type JobDeps } from "./job.ts";
import { writeRows } from "./store.ts";

// The final review's minor findings, each pinned.

const DOMAIN = "@import-minors.test";
const ACCOUNT = "vitest-import-minors";
const PASSWORD = "a-long-enough-password";
const d = (iso: string) => new Date(`${iso}T00:00:00.000Z`);
const NOW = new Date("2024-02-15T12:00:00.000Z");
const GOOGLE = sealSecret(
    JSON.stringify({
        kind: "google",
        tokens: { access: "at", refresh: "refresh-1", expiresAt: Number.MAX_SAFE_INTEGER },
    }),
);
const FATHOM = sealSecret(JSON.stringify({ kind: "fathom", token: "fathom-secret" }));
const apps: ReturnType<typeof buildApp>[] = [];
let accountId = "";
let projectId = "";

const json = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });

// Google and Fathom as the job and routes meet them, recording every call.
function sources(calls: URL[], options: { fathomPathRows?: number } = {}): typeof fetch {
    return (async (input: string | URL | Request, init?: RequestInit) => {
        const url = new URL(String(input));
        calls.push(url);
        if (url.hostname === "oauth2.googleapis.com") return json({});
        if (url.hostname === "analyticsdata.googleapis.com") {
            const body = JSON.parse(String(init?.body)) as {
                dimensions: { name: string }[];
                dateRanges: { startDate: string }[];
            };
            const date = body.dateRanges[0]!.startDate.replaceAll("-", "");
            const rows =
                body.dimensions.length === 1
                    ? [
                          {
                              dimensionValues: [{ value: date }],
                              metricValues: ["10", "2", "30", "12", "8", "600"].map((value) => ({
                                  value,
                              })),
                          },
                      ]
                    : [];
            return json({ rows, rowCount: rows.length });
        }
        if (url.hostname === "api.usefathom.com") {
            if (url.pathname.endsWith("/sites"))
                return json({ has_more: false, data: [{ id: "SITE", name: "Blog" }] });
            if (url.pathname.endsWith("/events"))
                return json({ has_more: false, data: [{ id: "E1", name: "Signup" }] });
            const date = (url.searchParams.get("date_from") ?? "2024-01-05").slice(0, 10);
            if (url.searchParams.get("entity") === "event")
                return json([{ date, conversions: 3, unique_conversions: 2 }]);
            const grouping = url.searchParams.get("field_grouping");
            if (grouping === "pathname" && options.fathomPathRows) {
                return json(
                    Array.from({ length: options.fathomPathRows }, (_, i) => ({
                        date,
                        pathname: `/p${i}`,
                        uniques: 1,
                        pageviews: 1,
                        visits: 1,
                        bounce_rate: 0,
                        avg_duration: 0,
                    })),
                );
            }
            return json(
                grouping
                    ? []
                    : [
                          {
                              date: "2024-01-05",
                              uniques: 4,
                              pageviews: 6,
                              visits: 5,
                              bounce_rate: 0,
                              avg_duration: 0,
                          },
                      ],
            );
        }
        throw new Error(`unexpected ${url}`);
    }) as typeof fetch;
}

function deps(fetchImpl: typeof fetch, mails: Mail[] = []): JobDeps {
    return {
        fetch: fetchImpl,
        sendMail: async (mail) => {
            mails.push(mail);
            return "logged";
        },
        appUrl: "https://app.test",
        now: () => NOW,
        sleep: async () => {},
    };
}

async function anImport(data: Record<string, unknown>, sealed: string | null) {
    const created = await prisma.historyImport.create({
        data: {
            projectId,
            source: "ga4",
            status: "queued",
            externalId: "11",
            firstDay: d("2024-01-01"),
            ...data,
        },
    });
    if (sealed) await prisma.importCredential.create({ data: { importId: created.id, sealed } });
    return created;
}

beforeAll(async () => {
    await prisma.user.deleteMany({ where: { email: { endsWith: DOMAIN } } });
    await prisma.account.deleteMany({ where: { name: ACCOUNT } });
    accountId = (await prisma.account.create({ data: { name: ACCOUNT } })).id;
    await prisma.user.create({
        data: {
            email: `admin${DOMAIN}`,
            passwordHash: await hashPassword(PASSWORD),
            memberships: { create: { accountId, role: "admin" } },
        },
    });
});

beforeEach(async () => {
    await prisma.project.deleteMany({ where: { accountId } });
    projectId = (
        await prisma.project.create({
            data: {
                name: "Blog",
                kind: "web",
                writeKey: `wk_import_minors_${Date.now()}`,
                accountId,
            },
        })
    ).id;
    await prisma.userDay.create({ data: { projectId, anonymousId: "own", day: d("2024-02-01") } });
});

afterAll(async () => {
    await prisma.user.deleteMany({ where: { email: { endsWith: DOMAIN } } });
    await prisma.account.deleteMany({ where: { name: ACCOUNT } });
    await Promise.all(apps.map((app) => app.close()));
    await prisma.$disconnect();
});

async function signedIn(fetchImpl: typeof fetch) {
    const app = buildApp({ imports: { fetch: fetchImpl, run: async () => {} } });
    apps.push(app);
    const cookie = (
        await injectSignIn(app, {
            headers: { "content-type": "application/json" },
            payload: { email: `admin${DOMAIN}`, password: PASSWORD },
        })
    ).headers["set-cookie"] as string;
    const call = (method: "GET" | "POST" | "DELETE", url: string, payload?: object) =>
        payload === undefined
            ? app.inject({ method, url, headers: { cookie } })
            : app.inject({
                  method,
                  url,
                  headers: { cookie, "content-type": "application/json" },
                  payload,
              });
    return { app, cookie, call };
}

describe("the job", () => {
    it("clears its cursor when it finishes", async () => {
        const run = await anImport({ cursor: { unit: 0, window: 0 } }, GOOGLE);
        await runImport(run.id, deps(sources([])));
        expect(
            await prisma.historyImport.findUniqueOrThrow({ where: { id: run.id } }),
        ).toMatchObject({ status: "done", cursor: null });
    });

    it("revokes Google's access at Google when it finishes, and when it fails", async () => {
        const calls: URL[] = [];
        const done = await anImport({}, GOOGLE);
        await runImport(done.id, deps(sources(calls)));
        expect(
            calls.filter((url) => url.href.startsWith("https://oauth2.googleapis.com/revoke")),
        ).toHaveLength(1);

        const refused: URL[] = [];
        const fail = await anImport({ firstDay: d("2024-01-01") }, GOOGLE);
        const signedOut = (async (input: string | URL | Request, init?: RequestInit) => {
            const url = new URL(String(input));
            refused.push(url);
            return url.hostname === "analyticsdata.googleapis.com"
                ? json({}, 401)
                : sources([])(input, init);
        }) as typeof fetch;
        await runImport(fail.id, deps(signedOut));
        expect(
            (await prisma.historyImport.findUniqueOrThrow({ where: { id: fail.id } })).status,
        ).toBe("failed");
        expect(
            refused.filter((url) => url.href.startsWith("https://oauth2.googleapis.com/revoke")),
        ).toHaveLength(1);
    });

    it("brings Fathom's page views as page_view events, beside its own events", async () => {
        const run = await anImport({ source: "fathom", externalId: "SITE" }, FATHOM);
        await runImport(run.id, deps(sources([])));
        const events = await prisma.importedEvent.findMany({
            where: { importId: run.id },
            select: { name: true, count: true, visitors: true },
            orderBy: { name: "asc" },
        });
        expect(events).toEqual([
            { name: "Signup", count: 3, visitors: 2 },
            { name: "page_view", count: 6, visitors: 4 },
        ]);
    });

    // A thousand rows a day are written: 10 seconds alone, and more than the 60
    // every other test gets when the whole suite is queued at the same database
    // (two of the seven full runs on 2026-11-13). Given the time it takes, as
    // the demo fill's uninstall test is, since a test that is given up on
    // keeps writing (vitest.config.ts).
    it("says when Fathom cut a day at 1,000 rows", { timeout: 240_000 }, async () => {
        const run = await anImport(
            { source: "fathom", externalId: "SITE", firstDay: d("2024-01-30") },
            FATHOM,
        );
        await runImport(run.id, deps(sources([], { fathomPathRows: 1000 })));
        expect(
            await prisma.historyImport.findUniqueOrThrow({ where: { id: run.id } }),
        ).toMatchObject({ status: "done", error: null, truncated: true });
    });

    it("fails an import that brought nothing, and says so", async () => {
        const mails: Mail[] = [];
        const empty = (async (input: string | URL | Request, init?: RequestInit) => {
            const url = new URL(String(input));
            return url.hostname === "analyticsdata.googleapis.com"
                ? json({ rows: [], rowCount: 0 })
                : sources([])(input, init);
        }) as typeof fetch;
        const run = await anImport({}, GOOGLE);
        await runImport(run.id, deps(empty, mails));
        expect(
            await prisma.historyImport.findUniqueOrThrow({ where: { id: run.id } }),
        ).toMatchObject({ status: "failed", error: "importNoDays" });
        expect(mails[0]!.text).toMatch(/nothing/i);
    });
});

describe("the routes", () => {
    it("drops a sign-in left unfinished for an hour, and does not count it toward the five", async () => {
        const { call } = await signedIn(sources([]));
        for (let i = 0; i < 4; i++)
            await prisma.historyImport.create({
                data: { projectId, source: "plausible", status: "done" },
            });
        const stale = await prisma.historyImport.create({
            data: {
                projectId,
                source: "ga4",
                status: "connecting",
                createdAt: new Date(Date.now() - 2 * 3_600_000),
            },
        });
        expect(
            (
                await call("POST", `/api/projects/${projectId}/imports/fathom`, {
                    token: "fathom-secret",
                })
            ).statusCode,
        ).toBe(200);
        expect(await prisma.historyImport.count({ where: { id: stale.id } })).toBe(0);
    });

    it("lists whether Fathom cut a day at 1,000 rows", async () => {
        const { call } = await signedIn(sources([]));
        await anImport({ source: "fathom", status: "done", truncated: true }, null);
        const listed = (await call("GET", `/api/projects/${projectId}/imports`)).json() as {
            imports: { truncated: boolean }[];
        };
        expect(listed.imports.map((each) => each.truncated)).toEqual([true]);
    });

    it("revokes Google's access when a Google import is deleted", async () => {
        const calls: URL[] = [];
        const { call } = await signedIn(sources(calls));
        const connecting = await anImport({ status: "connecting" }, GOOGLE);
        expect(
            (await call("DELETE", `/api/projects/${projectId}/imports/${connecting.id}`))
                .statusCode,
        ).toBe(204);
        expect(
            calls.filter((url) => url.href.startsWith("https://oauth2.googleapis.com/revoke")),
        ).toHaveLength(1);
    });

    it("lets only one of two imports started at once begin", async () => {
        const { call } = await signedIn(sources([]));
        const first = (
            await call("POST", `/api/projects/${projectId}/imports/fathom`, {
                token: "fathom-secret",
            })
        ).json() as { id: string };
        const second = (
            await call("POST", `/api/projects/${projectId}/imports/fathom`, {
                token: "fathom-secret",
            })
        ).json() as { id: string };
        const answers = await Promise.all([
            call("POST", `/api/projects/${projectId}/imports/${first.id}/start`, {
                siteId: "SITE",
            }),
            call("POST", `/api/projects/${projectId}/imports/${second.id}/start`, {
                siteId: "SITE",
            }),
        ]);
        expect(answers.map((answer) => answer.statusCode).sort()).toEqual([200, 409]);
    });

    it("refuses a first day after the last day the project can import", async () => {
        const { call } = await signedIn(sources([]));
        const { id } = (
            await call("POST", `/api/projects/${projectId}/imports/fathom`, {
                token: "fathom-secret",
            })
        ).json() as { id: string };
        const refused = await call("POST", `/api/projects/${projectId}/imports/${id}/start`, {
            siteId: "SITE",
            firstDay: "2024-02-10",
        });
        expect(refused.statusCode).toBe(400);
        expect(refused.json().error).toMatch(/nothing to import/i);
    });

    it("answers an upload over 50 MB in words", async () => {
        const { app, cookie } = await signedIn(sources([]));
        const huge = await app.inject({
            method: "POST",
            url: `/api/projects/${projectId}/imports/plausible`,
            headers: { cookie, "content-type": "application/zip" },
            payload: Buffer.alloc(50 * 1024 * 1024 + 1),
        });
        expect(huge.statusCode).toBe(413);
        expect(huge.json().error).toBe(
            "This file is larger than 50 MB, or would unzip to more than 150 MB",
        );
    });
});

describe("the reports", () => {
    const scope = (from: string, to: string) => {
        const parsed = parseScope({ from, to }, { createdAt: d("2023-01-01") }, NOW);
        if (!parsed.ok) throw new Error(parsed.error);
        return parsed.scope;
    };

    async function imported(rows: Parameters<typeof writeRows>[2]) {
        const run = await prisma.historyImport.create({
            data: {
                projectId,
                source: "ga4",
                status: "done",
                firstDay: d("2023-11-01"),
                lastDay: d("2024-01-24"),
            },
        });
        await writeRows(run.id, projectId, rows, []);
        return run;
    }

    it("keeps a wildcard page goal's conversions within the day's visitors", async () => {
        await imported([
            { day: d("2024-01-05"), dimension: "total", value: "", visitors: 5 },
            { day: d("2024-01-05"), dimension: "path", value: "/blog/a", visitors: 4, views: 4 },
            { day: d("2024-01-05"), dimension: "path", value: "/blog/b", visitors: 2, views: 2 },
        ]);
        const spans = [
            {
                importId: (await prisma.historyImport.findFirstOrThrow({ where: { projectId } }))
                    .id,
                source: "ga4" as const,
                from: d("2024-01-01"),
                to: d("2024-01-31"),
            },
        ];
        expect(await importedGoal(projectId, spans, { kind: "page", path: "/blog/*" })).toEqual({
            completions: 6,
            conversions: 5,
        });
    });

    it("counts an imported (other) in the rest, never as a row", async () => {
        await imported([
            { day: d("2024-01-05"), dimension: "country", value: "CA", visitors: 7 },
            { day: d("2024-01-05"), dimension: "country", value: "(other)", visitors: 3 },
            { day: d("2024-01-05"), dimension: "channel", value: "Referral", visitors: 2 },
            { day: d("2024-01-05"), dimension: "channel", value: "(other)", visitors: 9 },
        ]);
        const rows = await getBreakdownRows(
            projectId,
            scope("2024-01-01", "2024-01-31"),
            "country",
        );
        expect(rows.rows.map((row) => row.value)).toEqual(["CA"]);
        expect(rows.rest.visitors).toBe(3);
        const sources = await getSourcesReport(projectId, {
            from: d("2024-01-01"),
            to: d("2024-01-31"),
            dimension: "channel",
        });
        expect(sources.rows.map((row) => row.value)).toEqual(["Referral"]);
    });

    it("says how much of a bucket is imported, when only part of it is", async () => {
        await imported([{ day: d("2024-01-24"), dimension: "total", value: "", visitors: 5 }]);
        // Weeks over 120 days: the week of Monday 22 January holds 3 imported days (22–24) of 7.
        const series = await getVisitorSeries(projectId, scope("2023-10-01", "2024-01-28"));
        const week = series.lines[0]!.points.find((point) => point.label === "2024-01-22")!;
        expect(week).toMatchObject({ imported: "ga4", importedShare: 3 / 7 });
        const whole = series.lines[0]!.points.find((point) => point.label === "2024-01-08")!;
        expect(whole).not.toHaveProperty("importedShare");
    });
});
