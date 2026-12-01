import { Prisma } from "@prisma/client";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { prisma } from "../db.ts";
import { provisionProject } from "../provision.ts";
import { translateError } from "../i18n/locale.ts";
import { parseGoal, ruleCondition, ruleOf, type GoalRule } from "./rule.ts";

// What a goal is, and how one becomes a
// condition on raw events (§2.4).

describe("parseGoal", () => {
    const parse = (input: unknown, kind = "web") => parseGoal(input, kind);

    it("reads an event goal, with or without a property", () => {
        expect(parse({ name: "Signed up", kind: "event", eventName: "newsletter_signup" })).toEqual(
            {
                ok: true,
                name: "Signed up",
                rule: { kind: "event", eventName: "newsletter_signup" },
            },
        );
        expect(
            parse({
                name: "Etsy",
                kind: "event",
                eventName: "outbound_click",
                propertyKey: "$host",
                propertyValue: "www.etsy.com",
            }),
        ).toEqual({
            ok: true,
            name: "Etsy",
            rule: {
                kind: "event",
                eventName: "outbound_click",
                propertyKey: "$host",
                propertyValue: "www.etsy.com",
            },
        });
    });

    // Form submissions (web SDK 0.7.0): one form, by its id or name.
    it("reads an event goal on a form submission by its form", () => {
        expect(
            parse({
                name: "Newsletter",
                kind: "event",
                eventName: "form_submit",
                propertyKey: "$form",
                propertyValue: "newsletter",
            }),
        ).toEqual({
            ok: true,
            name: "Newsletter",
            rule: {
                kind: "event",
                eventName: "form_submit",
                propertyKey: "$form",
                propertyValue: "newsletter",
            },
        });
    });

    it("reads a page goal, exact or by prefix", () => {
        expect(parse({ name: "Thanks", kind: "page", path: "/thank-you" })).toMatchObject({
            ok: true,
            rule: { kind: "page", path: "/thank-you" },
        });
        expect(parse({ name: "Recipes", kind: "page", path: "/recipes/*" })).toMatchObject({
            ok: true,
            rule: { kind: "page", path: "/recipes/*" },
        });
    });

    it("trims the name", () => {
        expect(parse({ name: "  Signed up ", kind: "event", eventName: "x" })).toMatchObject({
            ok: true,
            name: "Signed up",
        });
    });

    it.each([
        ["an empty name", { name: " ", kind: "event", eventName: "x" }],
        ["a 61-character name", { name: "n".repeat(61), kind: "event", eventName: "x" }],
        ["an unknown kind", { name: "n", kind: "click" }],
        ["a bad event name", { name: "n", kind: "event", eventName: "Sign Up" }],
        [
            "a reserved key other than $host, $file and $form",
            { name: "n", kind: "event", eventName: "x", propertyKey: "$path", propertyValue: "/" },
        ],
        [
            "a key without a value",
            { name: "n", kind: "event", eventName: "x", propertyKey: "store" },
        ],
        [
            "a value without a key",
            { name: "n", kind: "event", eventName: "x", propertyValue: "amazon" },
        ],
        [
            "a 65-character key",
            {
                name: "n",
                kind: "event",
                eventName: "x",
                propertyKey: "k".repeat(65),
                propertyValue: "v",
            },
        ],
        [
            "a 201-character value",
            {
                name: "n",
                kind: "event",
                eventName: "x",
                propertyKey: "k",
                propertyValue: "v".repeat(201),
            },
        ],
        ["a path without /", { name: "n", kind: "page", path: "thank-you" }],
        ["a * in the middle", { name: "n", kind: "page", path: "/a/*/b" }],
        ["two trailing *", { name: "n", kind: "page", path: "/a**" }],
        ["a 129-character path", { name: "n", kind: "page", path: `/${"p".repeat(128)}` }],
        ["not an object", "goal"],
    ])("refuses %s", (_, input) => {
        expect(parse(input)).toMatchObject({ ok: false, error: expect.any(String) });
    });

    it("refuses a page goal on an extension", () => {
        expect(parse({ name: "n", kind: "page", path: "/" }, "extension")).toMatchObject({
            ok: false,
        });
    });

    // An app's goals can be a screen, by name or by prefix.
    it("reads a screen goal on an app, exact or by prefix", () => {
        expect(
            parse({ name: "Opened Settings", kind: "screen", screen: "Settings" }, "app"),
        ).toEqual({
            ok: true,
            name: "Opened Settings",
            rule: { kind: "screen", screen: "Settings" },
        });
        expect(
            parse({ name: "Any settings", kind: "screen", screen: "Settings*" }, "app"),
        ).toMatchObject({ ok: true, rule: { kind: "screen", screen: "Settings*" } });
    });

    it("refuses a screen goal that is not one, or is not an app's", () => {
        expect(parse({ name: "n", kind: "screen", screen: "Sett*ings" }, "app")).toEqual({
            ok: false,
            error: "screenStar",
        });
        expect(parse({ name: "n", kind: "screen", screen: " " }, "app")).toEqual({
            ok: false,
            error: "screenNeedsName",
        });
        expect(parse({ name: "n", kind: "screen", screen: "S".repeat(129) }, "app")).toMatchObject({
            ok: false,
        });
        expect(parse({ name: "n", kind: "screen", screen: "Settings" }, "web")).toEqual({
            ok: false,
            error: "screensAppOnly",
        });
        expect(parse({ name: "n", kind: "page", path: "/" }, "app")).toEqual({
            ok: false,
            error: "pagesWebsiteOnly",
        });
    });

    // The route answers in the reader's language, so the
    // rule refuses by a key and the numbers its sentence needs.
    it("refuses by a key, which each language says in its own words", () => {
        const refused = parse({ name: "n".repeat(61), kind: "page", path: "/" });
        expect(refused).toEqual({ ok: false, error: "nameLength", params: { max: 60 } });
        if (refused.ok) return;
        expect(translateError("en", refused)).toBe("The name must be 1 to 60 characters.");
        expect(translateError("fr", refused)).not.toBe(translateError("en", refused));
    });
});

describe("ruleOf", () => {
    it("reads a stored goal back as its rule", () => {
        const row = {
            kind: "event",
            eventName: "x",
            propertyKey: null,
            propertyValue: null,
            path: null,
        };
        expect(ruleOf(row)).toEqual({ kind: "event", eventName: "x" });
        expect(ruleOf({ ...row, propertyKey: "store", propertyValue: "amazon" })).toEqual({
            kind: "event",
            eventName: "x",
            propertyKey: "store",
            propertyValue: "amazon",
        });
        expect(
            ruleOf({
                kind: "page",
                eventName: null,
                propertyKey: null,
                propertyValue: null,
                path: "/a",
            }),
        ).toEqual({ kind: "page", path: "/a" });
        // A screen goal keeps its screen in the path column.
        expect(
            ruleOf({
                kind: "screen",
                eventName: null,
                propertyKey: null,
                propertyValue: null,
                path: "Settings*",
            }),
        ).toEqual({ kind: "screen", screen: "Settings*" });
    });
});

describe("ruleCondition", () => {
    const ACCOUNT = "vitest-goal-rules";
    let projectId: string;

    beforeAll(async () => {
        await prisma.account.deleteMany({ where: { name: ACCOUNT } });
        ({ projectId } = await provisionProject(ACCOUNT, "rules", "web"));
        const events: [string, Record<string, unknown>][] = [
            ["signup", {}],
            ["affiliate_click", { store: "amazon" }],
            ["affiliate_click", { store: "etsy" }],
            ["level_up", { level: 7 }],
            ["page_view", { $path: "/thank-you" }],
            ["page_view", { $path: "/thank-you/again" }],
            ["page_view", { $path: "/recipes/soup" }],
            ["page_view", { $path: "/recipes" }],
            ["page_view", { $path: "/100%_off/x" }],
            ["page_view", { $path: "/100xyoff/x" }],
            ["signup_page", { $path: "/thank-you" }],
            ["screen_view", { $screen: "Settings" }],
            ["screen_view", { $screen: "Settings › Account" }],
            ["screen_view", { $screen: "Notes" }],
            ["note_opened", { $screen: "Settings" }],
        ];
        await prisma.event.createMany({
            data: events.map(([name, props], index) => ({
                projectId,
                name,
                anonymousId: `v${index}`,
                ts: new Date("2026-10-01T10:00:00Z"),
                client: "web",
                clientVersion: "0.5.0",
                props: props as Prisma.InputJsonObject,
            })),
        });
    });

    afterAll(async () => {
        await prisma.account.deleteMany({ where: { name: ACCOUNT } });
        await prisma.$disconnect();
    });

    async function matching(rule: GoalRule): Promise<string[]> {
        const rows = await prisma.$queryRaw<{ name: string; path: string | null }[]>(Prisma.sql`
      SELECT e."name", COALESCE(e."props"->>'$path', e."props"->>'$screen') AS path FROM "Event" e
      WHERE e."projectId" = ${projectId} AND ${ruleCondition(rule)}
      ORDER BY 1, 2`);
        return rows.map((row) => (row.path ? `${row.name} ${row.path}` : row.name));
    }

    it("matches an event by name", async () => {
        expect(await matching({ kind: "event", eventName: "signup" })).toEqual(["signup"]);
    });

    it("matches a property exactly, and a number as text", async () => {
        expect(
            await matching({
                kind: "event",
                eventName: "affiliate_click",
                propertyKey: "store",
                propertyValue: "amazon",
            }),
        ).toHaveLength(1);
        expect(
            await matching({
                kind: "event",
                eventName: "level_up",
                propertyKey: "level",
                propertyValue: "7",
            }),
        ).toEqual(["level_up"]);
    });

    it("matches a page exactly, page views only", async () => {
        expect(await matching({ kind: "page", path: "/thank-you" })).toEqual([
            "page_view /thank-you",
        ]);
    });

    it("matches a page and everything under it with a trailing *", async () => {
        expect(await matching({ kind: "page", path: "/recipes/*" })).toEqual([
            "page_view /recipes/soup",
        ]);
        expect(await matching({ kind: "page", path: "/recipes*" })).toEqual([
            "page_view /recipes",
            "page_view /recipes/soup",
        ]);
    });

    it("matches a screen exactly, screen views only", async () => {
        expect(await matching({ kind: "screen", screen: "Settings" })).toEqual([
            "screen_view Settings",
        ]);
    });

    it("matches every screen starting with a prefix", async () => {
        expect(await matching({ kind: "screen", screen: "Settings*" })).toEqual([
            "screen_view Settings",
            "screen_view Settings › Account",
        ]);
    });

    it("reads % and _ in a prefix literally", async () => {
        expect(await matching({ kind: "page", path: "/100%_off*" })).toEqual([
            "page_view /100%_off/x",
        ]);
    });
});

describe("parseGoal and page_engagement", () => {
    it("refuses page_engagement as a goal's event", () => {
        expect(
            parseGoal({ name: "Read", kind: "event", eventName: "page_engagement" }, "web").ok,
        ).toBe(false);
    });
});
