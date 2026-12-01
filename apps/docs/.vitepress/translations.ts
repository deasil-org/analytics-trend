import { createHash } from "node:crypto";
import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import type { DocsLocale } from "./i18n/index.ts";

// What holds each translated page to its English one:
// a hash of the English it was translated from, and the parts of a page that
// must not change between languages: the headings' anchors, which links from
// the website, emails and other pages land on; the code, which a reader
// copies; and the links, which keep a reader in their language.

const DOCS = path.join(import.meta.dirname, "..");

/** The first 16 hex characters of the SHA-256 of an English page, as a translation records it. */
export function sourceHash(file: string): string {
    return createHash("sha256").update(readFileSync(file)).digest("hex").slice(0, 16);
}

/** Every English page, relative to apps/docs: the home, the guides, the reference and the articles. */
export function englishPages(): string[] {
    return [
        "index.md",
        ...["guide", "reference"].flatMap((dir) =>
            readdirSync(path.join(DOCS, dir))
                .filter((name) => name.endsWith(".md"))
                .sort()
                .map((name) => `${dir}/${name}`),
        ),
    ];
}

/** A page's translation, relative to apps/docs: guide/goals.md in French is fr/guide/goals.md. */
export function counterpart(page: string, locale: DocsLocale): string {
    return locale === "en" ? page : `${locale}/${page}`;
}

// VitePress's own slug function (vitepress/dist, from @mdit-vue/shared),
// copied because it cannot be imported from here: a heading's anchor is
// what this makes of its text, unless the heading names one itself. Its
// control-character regex is a filter here, which the linter allows.
const rSpecial = /[\s~`!@#$%^&*()\-_+=[\]{}|\\;:"'“”‘’<>,.?/]+/g;
const rCombining = /[̀-ͯ]/g;
const withoutControls = (text: string) =>
    [...text].filter((char) => char.charCodeAt(0) > 0x1f).join("");
const slugify = (text: string) =>
    withoutControls(text.normalize("NFKD").replace(rCombining, ""))
        .replace(rSpecial, "-")
        .replace(/-{2,}/g, "-")
        .replace(/^-+|-+$/g, "")
        .replace(/^(\d)/, "_$1")
        .toLowerCase();

// A fenced code block, at the start of a line or indented inside a list
// item, closed by the same fence at the same indent.
const FENCED = /^([ \t]*)(```|~~~)[^\n]*\n[\s\S]*?^\1\2[^\n]*$/gm;

/** The markdown with its fenced code blocks taken out, so a "## " in code is not a heading. */
function prose(markdown: string): string {
    return markdown.replace(FENCED, "");
}

/** Every ## to ###### heading's anchor, in order: its own {#id}, or the slug VitePress gives its text. */
export function headingIds(markdown: string): string[] {
    return [...prose(markdown).matchAll(/^#{2,6}\s+(.+?)\s*$/gm)].map(([, heading]) => {
        const own = /\{#([^}]+)\}\s*$/.exec(heading!);
        if (own) return own[1]!;
        return slugify(heading!.replace(/\[([^\]]*)\]\([^)]*\)/g, "$1").replace(/<[^>]+>/g, ""));
    });
}

/** Every fenced code block, fences included, in order. */
export function codeBlocks(markdown: string): string[] {
    return [...markdown.matchAll(FENCED)].map(([block]) => block);
}

/** Every link to a docs page by its absolute path: "/fr/guide/goals#x". Code is not read. */
export function internalLinks(markdown: string): string[] {
    return [...prose(markdown).matchAll(/\]\((\/[^)\s]*)\)/g)].map(([, target]) => target!);
}

/** A page's front matter, as flat key: value lines (articles.ts reads it the same way). */
export function frontMatter(markdown: string): Record<string, string> {
    const block = /^---\r?\n([\s\S]*?)\r?\n---/.exec(markdown);
    if (!block) return {};
    const fields: Record<string, string> = {};
    for (const line of block[1]!.split(/\r?\n/)) {
        const match = /^([A-Za-z][\w-]*):\s*(.*)$/.exec(line);
        if (match) fields[match[1]!] = match[2]!.trim().replace(/^(["'])(.*)\1$/, "$2");
    }
    return fields;
}
