import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { buildApp } from "../app.ts";
import { prisma } from "../db.ts";
import { LOCALES, type Locale } from "../i18n/locale.ts";
import { createToken } from "../tokens/tokens.ts";
import { DOCS_SECTIONS, DOCS_SOURCE_HASH } from "./docs-index.generated.ts";
import { sourceHash } from "./docs-source.ts";
import { docsLink, searchDocs } from "./search-docs.ts";

// search_docs: the index is built from the docs, finds the
// page a question is about in each language, and links to the heading itself.

const APP = "https://analyticstrend.com";

// The script that builds the index lives outside src, as it reads the docs
// package: loaded by path, so the type-check's rootDir does not follow it.
type IndexScript = {
    buildIndex: () => { sections: unknown[] };
    sectionsOf: (locale: Locale, page: string, markdown: string) => { text: string }[];
};
const script = async () =>
    (await import(
        /* @vite-ignore */ new URL("../../scripts/docs-index.ts", import.meta.url).href
    )) as IndexScript;

describe("the docs index", () => {
    it("the index is as new as the docs", () => {
        expect(
            DOCS_SOURCE_HASH,
            "the docs changed since the index was built: run pnpm --filter api docs:index",
        ).toBe(sourceHash());
    });

    it("is what the docs build now, not only built from the same files", async () => {
        expect(
            DOCS_SECTIONS,
            "the index script changed since the index was built: run pnpm --filter api docs:index",
        ).toEqual((await script()).buildIndex().sections);
    });

    it("has no empty section and no section twice", () => {
        for (const section of DOCS_SECTIONS)
            expect(
                section.text.trim(),
                `${section.locale} ${section.page} ${section.heading}`,
            ).not.toBe("");
        const ids = DOCS_SECTIONS.map(
            (section) => `${section.locale} ${section.page} #${section.anchor}`,
        );
        expect(ids.filter((id, at) => ids.indexOf(id) !== at)).toEqual([]);
    });

    it("keeps a code sample whole and strips layout markup around it", async () => {
        const fence = "```";
        const markdown = [
            "# Title",
            "",
            "Some <b>bold</b> text.",
            "",
            "::: tip",
            "A tip.",
            ":::",
            "",
            `${fence}html`,
            '<script src="/a.js"></script>',
            ":::",
            fence,
            "",
            "After.",
        ].join("\n");
        const [section] = (await script()).sectionsOf("en", "guide/x.md", markdown);
        expect(section!.text).toBe(
            [
                "Some bold text.",
                "",
                "A tip.",
                "",
                `${fence}html`,
                '<script src="/a.js"></script>',
                ":::",
                fence,
                "",
                "After.",
            ].join("\n"),
        );
    });

    it("keeps an inline code span whole, such as <head> or Promise<boolean>", async () => {
        const [section] = (await script()).sectionsOf(
            "en",
            "guide/x.md",
            [
                "# Title",
                "",
                "Put it in `<head>` and return `Promise<boolean>`, not <em>this</em>.",
            ].join("\n"),
        );
        expect(section!.text).toBe("Put it in `<head>` and return `Promise<boolean>`, not this.");
    });

    it("leaves articles out", () => {
        expect(DOCS_SECTIONS.length).toBeGreaterThan(0);
        expect(
            DOCS_SECTIONS.filter((section) => !/^(guide|reference)\//.test(section.page)),
        ).toEqual([]);
        expect(DOCS_SECTIONS.some((section) => section.page.startsWith("articles"))).toBe(false);
    });

    it("indexes every language, with no markup left in the text", () => {
        for (const locale of LOCALES)
            expect(DOCS_SECTIONS.some((section) => section.locale === locale)).toBe(true);
        for (const section of DOCS_SECTIONS) {
            // Code samples are kept as written; the rest has no markup.
            const prose = section.text
                .replace(/^(```|~~~)[\s\S]*?^\1/gm, "")
                .replace(/`[^`]*`/g, "");
            expect(prose).not.toMatch(/^\s*:::/m);
            expect(prose).not.toMatch(/<[a-z/][^>]*>/i);
            expect(section.text).not.toMatch(/^---\n/);
        }
    });

    it("anchors a heading as VitePress does", () => {
        const anchorOf = (locale: Locale, page: string, heading: string) =>
            DOCS_SECTIONS.find(
                (s) => s.locale === locale && s.page === page && s.heading === heading,
            )?.anchor;
        // A heading's own {#id}, and never as part of its text.
        expect(DOCS_SECTIONS.some((section) => /\{#/.test(section.heading))).toBe(false);
        for (const section of DOCS_SECTIONS)
            expect(section.anchor, `${section.locale} ${section.page} ${section.heading}`).toMatch(
                /^[a-z0-9_][a-z0-9_-]*$/,
            );
        expect(anchorOf("en", "guide/connect-ai.md", "Claude Code")).toBe("claude-code");
    });
});

describe("searchDocs", () => {
    it.each([
        ["en", "track event"],
        ["fr", "suivre un événement"],
        ["es", "registrar evento"],
        ["pt", "enviar evento"],
        ["de", "Ereignis senden"],
    ] as [Locale, string][])("finds how to track an event in %s", (locale, query) => {
        const found = searchDocs(query, locale, APP);
        const prefix = locale === "en" ? "" : `${locale}/`;
        expect(
            found.some((result) => result.link.startsWith(`${APP}/docs/${prefix}guide/events#`)),
            found.map((result) => result.link).join("\n"),
        ).toBe(true);
    });

    it("links a heading with an explicit anchor by it, in every language", () => {
        for (const locale of LOCALES) {
            const section = DOCS_SECTIONS.find(
                (s) =>
                    s.locale === locale &&
                    s.page === "guide/connect-ai.md" &&
                    s.heading === "Claude Code",
            );
            expect(section, locale).toBeDefined();
            expect(docsLink(APP, section!)).toBe(
                `${APP}/docs/${locale === "en" ? "" : `${locale}/`}guide/connect-ai#claude-code`,
            );
        }
    });

    it("links a heading without an id by VitePress's slug: accents folded away, punctuation to a hyphen", () => {
        const anchors = (locale: Locale, page: string) =>
            DOCS_SECTIONS.filter((s) => s.locale === locale && s.page === page).map(
                (s) => s.anchor,
            );
        expect(anchors("fr", "guide/events.md")).toContain("suivre-des-evenements");
        expect(anchors("fr", "guide/what-is-analyticstrend.md")).toContain(
            "qu-est-ce-qu-analyticstrend",
        );
        expect(anchors("fr", "guide/members-and-roles.md")).toContain("membres-et-roles");
        expect(anchors("es", "guide/install-app.md")).toContain("instalar-en-una-aplicacion");
        expect(anchors("de", "guide/events.md")).toContain("ereignisse-erfassen");
        expect(anchors("pt", "guide/events.md")).toContain("registrando-eventos");
    });

    it("answers at most 5 sections of at most 1,500 characters", () => {
        for (const query of ["project", "a", "events goals funnels install", "zzzqqqxxx"]) {
            const found = searchDocs(query, "en", APP);
            expect(found.length).toBeLessThanOrEqual(5);
            for (const result of found) expect(result.text.length).toBeLessThanOrEqual(1_500);
        }
        expect(searchDocs("event", "en", APP)).toHaveLength(5);
    });

    it("falls back to English when a language gives fewer than 5", () => {
        const found = searchDocs("goals funnels install", "fr", APP);
        expect(found.length).toBeGreaterThanOrEqual(5);
        expect(searchDocs("installation", "fr", APP)[0]!.link).toContain("/docs/fr/");
    });
});

describe("the search_docs tool", () => {
    const DOMAIN = "@mcp-search-docs.test";
    const ACCOUNT = "vitest-mcp-search-docs";
    const app = buildApp({ fillGoal: async () => {} });
    let secret = "";
    let id = 0;

    async function clean() {
        await prisma.user.deleteMany({ where: { email: { endsWith: DOMAIN } } });
        await prisma.account.deleteMany({ where: { name: ACCOUNT } });
    }

    beforeAll(async () => {
        await clean();
        const account = await prisma.account.create({ data: { name: ACCOUNT } });
        const user = await prisma.user.create({
            data: {
                email: `reader${DOMAIN}`,
                passwordHash: "x",
                locale: "fr",
                memberships: {
                    create: [{ accountId: account.id, role: "read", tokensAllowed: true }],
                },
            },
        });
        const made = await createToken({
            userId: user.id,
            accountId: account.id,
            name: "t",
            kind: "read",
            expiry: "1w",
            now: new Date(),
        });
        if (!made.ok) throw new Error(made.error);
        secret = made.secret;
    });

    afterAll(async () => {
        await clean();
        await app.close();
        await prisma.$disconnect();
    });

    async function search(args: Record<string, unknown>) {
        const response = await app.inject({
            method: "POST",
            url: "/mcp",
            headers: {
                authorization: `Bearer ${secret}`,
                "content-type": "application/json",
                accept: "application/json, text/event-stream",
            },
            payload: {
                jsonrpc: "2.0",
                id: ++id,
                method: "tools/call",
                params: { name: "search_docs", arguments: args },
            },
        });
        expect(response.statusCode).toBe(200);
        const result = response.json().result as {
            isError?: boolean;
            structuredContent: { results: { link: string }[] };
        };
        expect(result.isError).toBeUndefined();
        return result.structuredContent.results;
    }

    it("answers in the login's language by default", async () => {
        const results = await search({ query: "suivre un événement" });
        expect(results.length).toBeGreaterThan(0);
        expect(results[0]!.link).toContain("/docs/fr/");
    });

    it("answers in the language asked for", async () => {
        const results = await search({ query: "track event", language: "en" });
        expect(results[0]!.link).toMatch(
            /^https:\/\/analyticstrend\.com\/docs\/(guide|reference)\//,
        );
    });
});
