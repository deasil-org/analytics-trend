import { describe, expect, it } from "vitest";
import { READ_TOOLS, WRITE_TOOLS } from "../api/src/mcp/tool-names.ts";
import type { DocsLocale } from "./.vitepress/i18n/index.ts";
import { hasHeading, LOCALES, readPage, says, section } from "./docs-pages.ts";

// The MCP reference lists exactly the tools the server registers, as the
// script-tag test holds the reference to the script's attributes, and the
// guide says what a token is and is not, in every language.
const WORDING: Record<
    DocsLocale,
    {
        noDeletes: string;
        sixMonths: string;
        anAdmin: string;
        provider: string;
        rawEvents: string;
        projects: string;
    }
> = {
    en: {
        noDeletes: "No tool deletes",
        sixMonths: "6 months",
        anAdmin: "An Admin",
        provider: "provider",
        rawEvents: "raw events",
        projects: "projects",
    },
    fr: {
        noDeletes: "Aucun outil ne supprime",
        sixMonths: "6 mois",
        anAdmin: "Un Admin",
        provider: "fournisseur",
        rawEvents: "événements bruts",
        projects: "projets",
    },
    es: {
        noDeletes: "Ninguna herramienta elimina",
        sixMonths: "6 meses",
        anAdmin: "Un Admin",
        provider: "proveedor",
        rawEvents: "eventos sin procesar",
        projects: "proyectos",
    },
    pt: {
        noDeletes: "Nenhuma ferramenta exclui",
        sixMonths: "6 meses",
        anAdmin: "Um Admin",
        provider: "provedor",
        rawEvents: "eventos brutos",
        projects: "projetos",
    },
    de: {
        noDeletes: "Kein Werkzeug löscht",
        sixMonths: "6 Monaten",
        anAdmin: "Ein Admin",
        provider: "Anbieter",
        rawEvents: "Rohereignisse",
        projects: "Projekte",
    },
};

describe.each(LOCALES)("in %s", (locale) => {
    const words = WORDING[locale];
    const reference = readPage(locale, "reference/mcp-tools.md");
    const guide = readPage(locale, "guide/connect-ai.md");

    describe("the MCP tools reference", () => {
        it("has a heading for every tool the server registers, and for no other", () => {
            const headings = [...reference.matchAll(/^## `([a-z_]+)`(?: \{#[^}]+\})?$/gm)].map(
                ([, name]) => name,
            );
            expect(headings.sort()).toEqual([...READ_TOOLS, ...WRITE_TOOLS].sort());
        });

        it("says there are no delete tools", () => {
            expect(reference).toMatch(says(words.noDeletes, "i"));
        });

        // Without the blank line, Markdown reads the heading as the paragraph above's last line.
        it("sets every tool's heading apart from the text above it", () => {
            const lines = reference.split("\n");
            lines.forEach((line, index) => {
                if (line.startsWith("## `")) expect(lines[index - 1], line).toBe("");
            });
        });

        // A token that may make changes creates projects as well as goals and
        // funnels, so no tool that creates describes it by goals and funnels alone.
        it("names the token every create tool needs in the same words", () => {
            const lines = reference.split(String.fromCharCode(10));
            const needs = WRITE_TOOLS.filter((tool) => tool.startsWith("create_")).map((tool) => {
                const heading = lines.findIndex((line) => line.startsWith("## `" + tool + "`"));
                const paragraph = lines
                    .slice(heading + 2, lines.indexOf("", heading + 2))
                    .join(" ");
                return paragraph.slice(0, paragraph.indexOf(". "));
            });
            expect(new Set(needs).size, needs.join(" | ")).toBe(1);
        });

        it("has the home page name creating projects among what an assistant may do", () => {
            const feature =
                /details: >\n((?: {6}.*\n)+) {4}link: \/(?:[a-z]{2}\/)?guide\/connect-ai\n/.exec(
                    readPage(locale, "index.md"),
                );
            expect(feature?.[1]).toMatch(says(words.projects));
        });

        it("says search_docs results each carry their own link", () => {
            expect(section(reference, "link")).toContain("`search_docs`");
        });
    });

    describe("the Connect an AI assistant guide", () => {
        it("gives the address and the header", () => {
            expect(guide).toContain("https://analyticstrend.com/mcp");
            expect(guide).toContain("Authorization: Bearer at_pat_");
        });

        it("gives steps for each client it names", () => {
            for (const client of ["Claude Code", "Claude Desktop", "VS Code", "GitHub Copilot"]) {
                expect(guide, client).toMatch(new RegExp(`^### ${client}( \\{#[^}]+\\})?$`, "m"));
            }
            for (const id of ["claude-code", "claude-desktop", "cursor", "vs-code", "copilot"]) {
                expect(hasHeading(guide, id), id).toBe(true);
            }
            // Cursor became Grok Build on 30 November 2026; the old name stays
            // beside the new one, and so does the anchor older links use.
            expect(guide).toMatch(/^### Grok Build \([^)]*Cursor\) \{#cursor\}$/m);
            expect(guide).toContain(
                "claude mcp add --transport http analyticstrend https://analyticstrend.com/mcp",
            );
        });

        // A one-click link carries the server's address and nothing else: no
        // token, so the app signs in, and nothing a reader could not see.
        it("offers one-click links that add only the server, to sign in to", () => {
            const oneClick = section(guide, "one-click");
            const cursor = oneClick.match(
                /\(cursor:\/\/anysphere\.cursor-deeplink\/mcp\/install\?([^)]+)\)/,
            );
            const vscode = oneClick.match(
                /\(https:\/\/insiders\.vscode\.dev\/redirect\/mcp\/install\?([^)]+)\)/,
            );
            expect(cursor, "Grok Build").not.toBeNull();
            expect(vscode, "VS Code").not.toBeNull();
            const grok = new URLSearchParams(cursor![1]);
            expect(grok.get("name")).toBe("analyticstrend");
            expect(JSON.parse(atob(grok.get("config")!))).toEqual({
                url: "https://analyticstrend.com/mcp",
            });
            const code = new URLSearchParams(vscode![1]);
            expect(code.get("name")).toBe("analyticstrend");
            expect(JSON.parse(code.get("config")!)).toEqual({
                type: "http",
                url: "https://analyticstrend.com/mcp",
            });
        });

        it("names the manage access as the approval page does", async () => {
            const connect = (await import(`../web/app/i18n/messages/${locale}/connect.ts`))
                .default as { accessManage: string };
            expect(section(guide, "sign-in")).toMatch(says(connect.accessManage));
        });

        it("states the six-month limit and the Admin's permission", () => {
            expect(guide).toMatch(says(words.sixMonths));
            expect(guide).toMatch(says(words.anAdmin));
        });

        it("leads with one click, then signing in, with steps for Claude, ChatGPT and Gemini", () => {
            const afterStart = guide.slice(guide.search(/^## .*{#before-you-start}$/m));
            const headings = [...afterStart.matchAll(/^## .*$/gm)].map(([line]) => line);
            expect(headings[1], "the first section after Before you start").toMatch(
                /{#one-click}$/,
            );
            expect(headings[2], "the second").toMatch(/{#sign-in}$/);
            expect(hasHeading(guide, "sign-in")).toBe(true);
            const signIn = section(guide, "sign-in");
            expect(signIn).toMatch(/^### Claude( {#[^}]+})?$/m);
            expect(signIn).toMatch(/^### ChatGPT( {#[^}]+})?$/m);
            expect(signIn).toMatch(/^### Gemini( {#[^}]+})?$/m);
            expect(signIn).toContain("https://analyticstrend.com/mcp");
        });

        it("no longer says apps that accept only OAuth cannot connect", () => {
            const yet = "(?:yet|encore|todavía|ainda|noch nicht)";
            expect(guide).not.toMatch(
                new RegExp(`OAuth[^.]*\\b${yet}\\b|\\b${yet}\\b[^.]*OAuth`, "i"),
            );
        });

        it("asks the four new questions", () => {
            expect(guide).toContain("`link`");
            for (const tool of ["describe_project", "search_docs", "check_install"])
                expect(guide, tool).toContain("`" + tool + "`");
        });

        it("says where the answers go, and what the server never answers with", () => {
            expect(guide).toMatch(says(words.provider));
            expect(guide).toMatch(says(words.rawEvents, "i"));
        });
    });
});
