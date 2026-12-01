// @vitest-environment node
import { describe, expect, it } from "vitest";
import { allMessages } from "../i18n/messages.server.ts";
import { createHash } from "node:crypto";
import { LOCALES } from "../i18n/locales.ts";
import {
    type Answer,
    createDemoDoor,
    createDemoIds,
    DEMO_PASSES_PER_ADDRESS,
    DEMO_SCREENS_PER_ADDRESS,
    DEMO_SCREENS_PER_MINUTE,
    keepDemoPass,
} from "./demo-door.server.ts";
import { createDemoPasses } from "./demo-pass.server.ts";

// The demo's limits, asked before anything is rendered. On 2026-11-13 they
// were asked in the loaders, after three API calls and before a whole error
// page: 36,000 refusals in half an hour took the site down as surely as the
// screens would have.

const DEMO: ReadonlySet<string> = new Set(["p-demo"]);
const KEY = Buffer.alloc(32, 7);
type More = { pass?: string; method?: string };

// Without `passNeeded`, the door as it was before the pass: the limits' tests
// are about what is counted, whoever is let in.
function doorAt(ids: ReadonlySet<string> | null = DEMO, passNeeded = false) {
    const clock = { at: 1_000_000 };
    const passes = createDemoPasses({ key: KEY, now: () => clock.at });
    const door = createDemoDoor({
        demoIds: () => ids,
        passes,
        passNeeded: () => passNeeded,
        now: () => clock.at,
        hops: () => 1,
    });
    const raw = (url: string, from?: string, cookie?: string, more: More = {}) =>
        door({
            method: more.method,
            url,
            headers: {
                ...(from ? { "x-forwarded-for": from } : {}),
                ...(cookie ? { cookie } : {}),
                ...(more.pass ? { "x-demo-pass": more.pass } : {}),
            },
        });
    // What the door answered by itself, or null when it let the request in.
    const ask = (...asked: Parameters<typeof raw>): Answer | null => {
        const result = raw(...asked);
        return result && "status" in result ? result : null;
    };
    return { clock, ask, raw, passes };
}

// A different address for every number.
const address = (index: number) => `203.0.${Math.floor(index / 250)}.${index % 250}`;

// Everyone's screens for this minute, each from its own address.
function useTheMinute(ask: ReturnType<typeof doorAt>["ask"], url = "/projects/p-demo") {
    for (let index = 0; index < DEMO_SCREENS_PER_MINUTE; index++)
        expect(ask(url, address(index))).toBeNull();
}

// A page's text as it is read, its HTML escapes undone.
const read = (html: string) =>
    html
        .replaceAll("&#39;", "'")
        .replaceAll("&quot;", '"')
        .replaceAll("&lt;", "<")
        .replaceAll("&gt;", ">")
        .replaceAll("&amp;", "&");

describe("the demo's door", () => {
    it("lets a demo screen in", () => {
        const { ask } = doorAt();
        expect(ask("/projects/p-demo/journeys?range=7", "203.0.113.5")).toBeNull();
    });

    it("turns everyone away once the minute's screens are used, and lets them in the next minute", () => {
        const { clock, ask } = doorAt();
        useTheMinute(ask);

        const refused = ask("/projects/p-demo/sources", "198.51.100.7");
        expect(refused?.status).toBe(503);
        expect(refused?.headers["retry-after"]).toBe("60");

        clock.at += 60_000;
        expect(ask("/projects/p-demo/sources", "198.51.100.7")).toBeNull();
    });

    it("turns one address away after its screens, and lets another in", () => {
        const { clock, ask } = doorAt();
        // Two seconds apart: thirty a minute, under everyone's limit.
        for (let screen = 0; screen < DEMO_SCREENS_PER_ADDRESS; screen++) {
            expect(ask("/projects/p-demo", "203.0.113.50")).toBeNull();
            clock.at += 2_000;
        }

        const refused = ask("/projects/p-demo", "203.0.113.50");
        expect(refused?.status).toBe(429);
        expect(refused?.headers["retry-after"]).toBe("300");
        expect(ask("/projects/p-demo", "198.51.100.50")).toBeNull();
    });

    // Every language's demo screens count against the same limit, so four more
    // languages are not four times the screens a crawler can load.
    it("counts every language against one address's limit", () => {
        const { clock, ask } = doorAt();
        const forms = ["/projects/p-demo", "/de/projects/p-demo", "/fr/projects/p-demo/journeys"];
        for (let screen = 0; screen < DEMO_SCREENS_PER_ADDRESS; screen++) {
            expect(ask(forms[screen % forms.length]!, "203.0.113.77")).toBeNull();
            clock.at += 2_000;
        }
        expect(ask("/es/projects/p-demo", "203.0.113.77")?.status).toBe(429);
    });

    it("gives an address its place back when everyone's are used", () => {
        const { clock, ask } = doorAt();
        useTheMinute(ask);
        // Far more than one address may load, all turned away as busy.
        for (let attempt = 0; attempt < DEMO_SCREENS_PER_ADDRESS * 2; attempt++) {
            expect(ask("/projects/p-demo", "198.51.100.7")?.status).toBe(503);
        }

        clock.at += 60_000;
        expect(ask("/projects/p-demo", "198.51.100.7")).toBeNull();
    });

    it("counts a request with no address against everyone's limit only", () => {
        const { clock, ask } = doorAt();
        for (let minute = 0; minute < 4; minute++) {
            for (let screen = 0; screen < DEMO_SCREENS_PER_MINUTE; screen++)
                expect(ask("/projects/p-demo")).toBeNull();
            expect(ask("/projects/p-demo")?.status).toBe(503);
            clock.at += 60_000;
        }
    });

    it("never counts a member's own project", () => {
        const { ask } = doorAt();
        for (let screen = 0; screen < 500; screen++)
            expect(ask("/projects/p-site/events", "203.0.113.5")).toBeNull();
        expect(ask("/projects/p-demo", "203.0.113.5")).toBeNull();
    });

    it("counts the demo's data requests, its localized screens and /demo", () => {
        const forms = [
            "/projects/p-demo.data",
            "/fr/projects/p-demo/journeys",
            "/de/projects/p-demo/sources.data?range=7",
            "/demo",
            "/es/demo",
            "/projects/p-demo/",
        ];
        const { ask } = doorAt();
        for (let index = 0; index < DEMO_SCREENS_PER_MINUTE; index++)
            expect(ask(forms[index % forms.length]!, address(index))).toBeNull();

        for (const form of forms) expect(ask(form, "198.51.100.7")?.status, form).toBe(503);
    });

    it("reads an address written in upper case or percent-encoded as the same screen", () => {
        const { ask } = doorAt();
        useTheMinute(ask);

        for (const form of [
            "/PROJECTS/p-demo/journeys",
            "/%70rojects/p-demo",
            "/FR/Projects/p-demo",
            "/Demo",
        ]) {
            expect(ask(form, "198.51.100.7")?.status, form).toBe(503);
        }
    });

    it("leaves every other page alone", () => {
        const { ask } = doorAt();
        useTheMinute(ask);

        for (const page of [
            "/",
            "/login",
            "/fr/pricing",
            "/projects",
            "/projects/new",
            "/demography",
            "/assets/entry.js",
            "/projects/p-site.data",
        ]) {
            expect(ask(page, "198.51.100.7"), page).toBeNull();
        }
    });

    // A deploy while a crawl is on: the server starts with no list of the
    // demo's projects, and must not render every screen until it has one.
    it("while the demo's projects are not known, counts project pages asked for without a session, and no others", () => {
        const { ask } = doorAt(null);
        for (let index = 0; index < DEMO_SCREENS_PER_MINUTE; index++)
            expect(ask("/projects/whichever/journeys", address(index))).toBeNull();
        expect(ask("/projects/whichever/journeys", "198.51.100.7")?.status).toBe(503);

        for (let screen = 0; screen < 200; screen++) {
            expect(
                ask(
                    "/projects/p-site/events",
                    "198.51.100.8",
                    "theme=dark; analyticstrend_session=abc",
                ),
            ).toBeNull();
        }
        expect(ask("/login", "198.51.100.9")).toBeNull();
    });

    // The demo offers no downloads: a crawler asked for thousands of them.
    it("answers the demo's CSV as not found, without counting it", () => {
        const { ask } = doorAt();
        for (let attempt = 0; attempt < 500; attempt++) {
            const refused = ask("/projects/p-demo/journeys.csv?range=7", "203.0.113.5");
            expect(refused?.status).toBe(404);
            expect(refused?.headers["content-type"]).toBe("text/plain; charset=utf-8");
        }
        expect(ask("/fr/projects/p-demo/sources.CSV", "203.0.113.5")?.status).toBe(404);
        expect(ask("/projects/p-demo", "203.0.113.5")).toBeNull();
        expect(ask("/projects/p-site/pages.csv", "203.0.113.5")).toBeNull();
    });

    // Until the demo's projects are known, a project asked for without a
    // session is only taken for the demo's. Its download is counted as a screen
    // and let in, for the loader to answer: not found for the demo, and the way
    // to sign in for a member whose session has run out.
    it("while the demo's projects are not known, counts a download asked for without a session and lets it in", () => {
        const { ask } = doorAt(null);
        useTheMinute(ask, "/projects/whichever/pages.csv");
        expect(ask("/projects/whichever/pages.csv", "198.51.100.7")?.status).toBe(503);
        expect(ask("/demo.csv", "198.51.100.8")?.status).toBe(404);
    });

    it("answers a page with the busy page in its language", () => {
        const words = allMessages("fr").common as Record<string, string>;
        const { ask } = doorAt();
        useTheMinute(ask);

        const refused = ask("/fr/projects/p-demo/journeys", "198.51.100.7")!;
        expect(refused.headers).toMatchObject({
            "content-type": "text/html; charset=utf-8",
            "cache-control": "no-store",
            "x-robots-tag": "noindex, nofollow",
            "content-security-policy": "default-src 'none'; style-src 'unsafe-inline'",
        });
        expect(refused.body).toContain('<html lang="fr">');
        expect(refused.body).toContain('href="/fr"');
        expect(refused.body).not.toContain("<script");
        const text = read(refused.body);
        expect(text).toContain(words.busyTitle);
        expect(text).toContain(words.busyLine);
        expect(text).toContain(words.takeMeHome);
        expect(text).toContain("503");
    });

    it("answers a data request with one line", () => {
        const words = allMessages("en").common as Record<string, string>;
        const { ask } = doorAt();
        useTheMinute(ask);

        const refused = ask("/projects/p-demo/journeys.data?range=7", "198.51.100.7")!;
        expect(refused.status).toBe(503);
        expect(refused.headers["content-type"]).toBe("text/plain; charset=utf-8");
        expect(refused.headers["cache-control"]).toBe("no-store");
        expect(refused.body).toBe(words.busyLine);
    });
});

describe("the demo's projects, as the door knows them", () => {
    const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

    it("says nothing is known until the first answer", async () => {
        let answer!: (ids: string[]) => void;
        const ids = createDemoIds({ load: () => new Promise((resolve) => (answer = resolve)) });

        expect(ids()).toBeNull();
        answer(["p-demo"]);
        await settle();
        expect(ids()).toEqual(new Set(["p-demo"]));
    });

    it("keeps the last answer while the next is fetched, and when the API fails", async () => {
        let at = 0;
        let calls = 0;
        const answers = [
            () => Promise.resolve(["a"]),
            () => Promise.reject(new Error("down")),
            () => Promise.resolve(["b"]),
        ];
        const ids = createDemoIds({
            load: () => answers[calls++]!(),
            ttlMs: 60_000,
            retryMs: 5_000,
            now: () => at,
        });

        ids();
        await settle();
        expect(ids()).toEqual(new Set(["a"]));

        // A minute on, the answer is old: it is still given, and a new one asked for.
        at = 60_000;
        expect(ids()).toEqual(new Set(["a"]));
        await settle();
        expect(calls).toBe(2);
        expect(ids()).toEqual(new Set(["a"]));

        at = 65_000;
        ids();
        await settle();
        expect(ids()).toEqual(new Set(["b"]));
    });

    it("asks once however many requests arrive together", async () => {
        let calls = 0;
        let answer!: (ids: string[]) => void;
        const ids = createDemoIds({
            load: () => {
                calls += 1;
                return new Promise((resolve) => (answer = resolve));
            },
        });

        for (let request = 0; request < 50; request++) ids();
        expect(calls).toBe(1);
        answer([]);
        await settle();
        expect(ids()).toEqual(new Set());
    });

    it("waits before trying again after a failure", async () => {
        let at = 0;
        let calls = 0;
        const ids = createDemoIds({
            load: () => {
                calls += 1;
                return Promise.reject(new Error("down"));
            },
            retryMs: 5_000,
            now: () => at,
        });

        ids();
        await settle();
        at = 1_000;
        expect(ids()).toBeNull();
        await settle();
        expect(calls).toBe(1);

        at = 5_000;
        ids();
        await settle();
        expect(calls).toBe(2);
    });
});

// The pass. The limits above kept the site up, but they
// count everyone together: for as long as a crawl lasted, a person was told
// the demo was busy. A person gets a pass by a press; a crawler following
// links never does, and without one it is given a small page, not a screen.
describe("the demo's door, with the pass needed", () => {
    const PAGE = "/projects/p-demo/journeys?range=7";
    const SESSION = "theme=dark; analyticstrend_session=abc";

    it("gives a page asked for without a pass the small page, and counts nothing", () => {
        const { ask, passes } = doorAt(DEMO, true);
        for (let attempt = 0; attempt < 500; attempt++) {
            const answer = ask(PAGE, "203.0.113.5");
            expect(answer?.status).toBe(403);
            expect(answer?.headers["content-type"]).toBe("text/html; charset=utf-8");
            expect(answer?.headers["cache-control"]).toBe("no-store");
            expect(answer?.headers["x-robots-tag"]).toBe("noindex, nofollow");
            expect(answer?.headers["retry-after"]).toBeUndefined();
        }
        expect(ask("/demo", "203.0.113.5")?.status).toBe(403);
        expect(ask("/fr/projects/p-demo", "203.0.113.5")?.status).toBe(403);
        // None of those used a screen, that address's or anyone's.
        const pass = passes.issue();
        for (let index = 0; index < DEMO_SCREENS_PER_MINUTE; index++)
            expect(ask(PAGE, "203.0.113.5", undefined, { pass })).toBeNull();
    });

    it("lets a good pass in, from the header or the address, and gives the app the address without it", () => {
        const { raw, passes } = doorAt(DEMO, true);
        const pass = passes.issue();
        expect(raw(PAGE, "203.0.113.5", undefined, { pass })).toBeNull();
        expect(raw(`${PAGE}&pass=${pass}`, "203.0.113.5")).toEqual({ url: PAGE, pass });
        expect(raw(`/projects/p-demo?pass=${pass}`, "203.0.113.5")).toEqual({
            url: "/projects/p-demo",
            pass,
        });
        expect(
            raw(`/de/projects/p-demo/sources.data?pass=${pass}&_routes=a`, "203.0.113.5"),
        ).toEqual({
            url: "/de/projects/p-demo/sources.data?_routes=a",
            pass,
        });
        expect(raw(`/demo?pass=${pass}`, "203.0.113.5")).toEqual({ url: "/demo", pass });
    });

    it("answers a data request without a pass in one line, saying a pass is needed", () => {
        const { ask } = doorAt(DEMO, true);
        const answer = ask("/projects/p-demo/sources.data?range=30", "203.0.113.5");
        expect(answer?.status).toBe(403);
        expect(answer?.headers["x-demo-pass"]).toBe("needed");
        expect(answer?.headers["content-type"]).toBe("text/plain; charset=utf-8");
        expect(answer?.headers["cache-control"]).toBe("no-store");
        expect(answer?.body).not.toContain("<");
    });

    it("treats a pass that has run out, or is not genuine, as none", () => {
        const { clock, ask, passes } = doorAt(DEMO, true);
        const pass = passes.issue();
        expect(ask(PAGE, "203.0.113.5", undefined, { pass: `${pass}x` })?.status).toBe(403);
        expect(ask("/projects/p-demo?pass=not-a-pass", "203.0.113.5")?.status).toBe(403);
        clock.at += 2 * 3_600_000;
        expect(ask(PAGE, "203.0.113.5", undefined, { pass })?.status).toBe(403);
        expect(ask(`/projects/p-demo?pass=${pass}`, "203.0.113.5")?.status).toBe(403);
    });

    // Someone signed in may look at the demo beside their own projects. A
    // session cookie anyone can make up must not use what pass holders share.
    it("asks nobody signed in for a pass, and counts them apart from pass holders", () => {
        const { ask, passes } = doorAt(DEMO, true);
        for (let index = 0; index < DEMO_SCREENS_PER_MINUTE; index++)
            expect(ask("/projects/p-demo", address(index), SESSION)).toBeNull();
        expect(ask("/projects/p-demo", "198.51.100.7", SESSION)?.status).toBe(503);

        const pass = passes.issue();
        for (let index = 0; index < DEMO_SCREENS_PER_MINUTE; index++) {
            expect(ask("/projects/p-demo", address(index + 500), undefined, { pass })).toBeNull();
        }
        expect(ask("/projects/p-demo", "198.51.100.8", undefined, { pass })?.status).toBe(503);
    });

    it("takes a pass out of the address of someone signed in, and does not put it back", () => {
        const { raw } = doorAt(DEMO, true);
        expect(raw("/projects/p-demo?range=7&pass=whatever", "203.0.113.5", SESSION)).toEqual({
            url: "/projects/p-demo?range=7",
            pass: null,
        });
    });

    it("still answers the demo's CSV as not found, with a pass or without", () => {
        const { ask, passes } = doorAt(DEMO, true);
        expect(ask("/projects/p-demo/journeys.csv", "203.0.113.5")?.status).toBe(404);
        expect(
            ask("/projects/p-demo/journeys.csv", "203.0.113.5", undefined, { pass: passes.issue() })
                ?.status,
        ).toBe(404);
    });

    it("holds pass holders to one address's limit, and to everyone's", () => {
        const { clock, ask, passes } = doorAt(DEMO, true);
        const pass = passes.issue();
        for (let screen = 0; screen < DEMO_SCREENS_PER_ADDRESS; screen++) {
            if (screen % 50 === 0) clock.at += 61_000;
            expect(ask(PAGE, "203.0.113.5", undefined, { pass })).toBeNull();
        }
        const refused = ask(PAGE, "203.0.113.5", undefined, { pass });
        expect(refused?.status).toBe(429);
        expect(refused?.headers["retry-after"]).toBe("300");

        clock.at += 61_000;
        for (let index = 0; index < DEMO_SCREENS_PER_MINUTE; index++)
            expect(ask(PAGE, address(index), undefined, { pass })).toBeNull();
        expect(ask(PAGE, "198.51.100.7", undefined, { pass })?.status).toBe(503);
    });

    // A member's own project, and every other page, are no business of the pass.
    it("asks for no pass anywhere else", () => {
        const { raw } = doorAt(DEMO, true);
        expect(raw("/projects/p-site/events", "203.0.113.5")).toBeNull();
        expect(raw("/pricing?pass=x", "203.0.113.5")).toBeNull();
        expect(raw("/login", "203.0.113.5")).toBeNull();
    });
});

describe("asking the door for a pass", () => {
    const press = (
        ask: ReturnType<typeof doorAt>["ask"],
        from: string,
        old?: string,
        url = "/demo/pass",
    ) => ask(url, from, undefined, { method: "POST", pass: old });

    it("gives one on a press, the same to everyone that hour, in any language's address", () => {
        const { ask, passes } = doorAt(DEMO, true);
        const answer = press(ask, "203.0.113.5");
        expect(answer?.status).toBe(200);
        expect(answer?.headers["content-type"]).toBe("application/json; charset=utf-8");
        expect(answer?.headers["cache-control"]).toBe("no-store");
        expect(JSON.parse(answer!.body)).toEqual({ pass: passes.issue() });
        expect(JSON.parse(press(ask, "198.51.100.7", undefined, "/fr/demo/pass")!.body)).toEqual({
            pass: passes.issue(),
        });
    });

    it("replaces one that has run out", () => {
        const { clock, ask, passes } = doorAt(DEMO, true);
        const old = passes.issue();
        clock.at += 5 * 3_600_000;
        const answer = press(ask, "203.0.113.5", old);
        expect(answer?.status).toBe(200);
        expect(passes.judge(JSON.parse(answer!.body).pass)).toBe("good");
    });

    it("refuses to replace one that was never genuine", () => {
        const { ask } = doorAt(DEMO, true);
        expect(press(ask, "203.0.113.5", "1794600000.not-ours")?.status).toBe(403);
    });

    it("gives one address at most 20 in five minutes", () => {
        const { clock, ask } = doorAt(DEMO, true);
        for (let attempt = 0; attempt < DEMO_PASSES_PER_ADDRESS; attempt++)
            expect(press(ask, "203.0.113.5")?.status).toBe(200);
        const refused = press(ask, "203.0.113.5");
        expect(refused?.status).toBe(429);
        expect(refused?.headers["retry-after"]).toBe("300");
        expect(press(ask, "198.51.100.7")?.status).toBe(200);
        clock.at += 301_000;
        expect(press(ask, "203.0.113.5")?.status).toBe(200);
    });

    it("is a page like any other when it is not a press", () => {
        const { ask } = doorAt(DEMO, true);
        expect(ask("/demo/pass", "203.0.113.5")?.headers["content-type"]).toBe(
            "text/html; charset=utf-8",
        );
    });
});

describe("the demo's door, with the pass switched off", () => {
    it("asks for none, and still takes a pass out of the address", () => {
        const { raw } = doorAt(DEMO, false);
        expect(raw("/projects/p-demo", "203.0.113.5")).toBeNull();
        expect(raw("/projects/p-demo?pass=x&range=7", "203.0.113.5")).toEqual({
            url: "/projects/p-demo?range=7",
            pass: null,
        });
    });

    it("is switched off by DEMO_PASS=off, and by nothing else", () => {
        const before = process.env.DEMO_PASS;
        const door = createDemoDoor({
            demoIds: () => DEMO,
            passes: createDemoPasses({ key: KEY }),
            hops: () => 1,
        });
        const page = { url: "/projects/p-demo", headers: {} };
        try {
            delete process.env.DEMO_PASS;
            expect(door(page)).toMatchObject({ status: 403 });
            process.env.DEMO_PASS = "on";
            expect(door(page)).toMatchObject({ status: 403 });
            process.env.DEMO_PASS = "off";
            expect(door(page)).toBeNull();
        } finally {
            if (before === undefined) delete process.env.DEMO_PASS;
            else process.env.DEMO_PASS = before;
        }
    });
});

// /demo answers with a redirect to the demo's first project. The pass came in
// the address and the app never saw it, so the server puts it back.
describe("a redirect within the demo", () => {
    it("keeps the pass, in every language", () => {
        expect(keepDemoPass("/projects/p-demo", "PASS")).toBe("/projects/p-demo?pass=PASS");
        expect(keepDemoPass("/fr/projects/p-demo?range=7", "PASS")).toBe(
            "/fr/projects/p-demo?range=7&pass=PASS",
        );
        expect(keepDemoPass("/projects/p-demo/events#top", "PASS")).toBe(
            "/projects/p-demo/events?pass=PASS#top",
        );
        expect(keepDemoPass("/de/demo", "PASS")).toBe("/de/demo?pass=PASS");
    });

    it("gives the pass to no other page, and to no other site", () => {
        for (const elsewhere of [
            "/login",
            "/",
            "/pricing",
            "https://elsewhere.example/projects/p-demo",
            "//elsewhere.example/demo",
            "/\\elsewhere.example/demo",
            "projects/p-demo",
        ]) {
            expect(keepDemoPass(elsewhere, "PASS"), elsewhere).toBe(elsewhere);
        }
    });
});

describe("the small page", () => {
    it.each(LOCALES)("is written in the address's language: %s", (locale) => {
        const words = allMessages(locale).common as Record<string, string>;
        const { ask } = doorAt(DEMO, true);
        const page = ask(
            `${locale === "en" ? "" : `/${locale}`}/projects/p-demo/journeys`,
            "203.0.113.5",
        )!;
        expect(page.body).toContain(`<html lang="${locale}">`);
        const text = read(page.body);
        for (const key of [
            "demoPassTitle",
            "demoPassLine",
            "demoPassButton",
            "demoPassNoScript",
            "demoPassFailed",
        ]) {
            expect(words[key], key).toBeTruthy();
            expect(text, key).toContain(words[key]);
        }
    });

    // Its one script runs because the policy names it, and nothing else may.
    it("names its script by its hash, and allows nothing else", () => {
        const { ask } = doorAt(DEMO, true);
        const page = ask("/projects/p-demo", "203.0.113.5")!;
        const scripts = [...page.body.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(
            (match) => match[1]!,
        );
        expect(scripts).toHaveLength(1);
        const hash = createHash("sha256").update(scripts[0]!).digest("base64");
        expect(page.headers["content-security-policy"]).toBe(
            `default-src 'none'; style-src 'unsafe-inline'; script-src 'sha256-${hash}'; connect-src 'self'; base-uri 'none'; form-action 'none'`,
        );
        expect(page.body).not.toMatch(/<script[^>]+src=|<link|<img/);
    });

    it("is the same string every time", () => {
        const { ask } = doorAt(DEMO, true);
        expect(ask("/projects/p-demo", "203.0.113.5")!.body).toBe(
            ask("/projects/p-demo/events?range=30", "198.51.100.7")!.body,
        );
    });
});
