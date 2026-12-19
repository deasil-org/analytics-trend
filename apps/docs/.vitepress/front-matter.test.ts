import { readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import matter from "gray-matter";
import { describe, expect, it } from "vitest";

// The build reads every page's front matter as YAML and stops at the first one
// it cannot parse, so a translated description with ": " in it breaks the deploy.
// This reads them the same way, so the test suite catches it first.

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const SKIP = new Set(["node_modules", ".vitepress", "public", "dist"]);

function pages(dir: string): string[] {
    return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
        if (SKIP.has(entry.name)) return [];
        const path = join(dir, entry.name);
        if (entry.isDirectory()) return pages(path);
        return entry.name.endsWith(".md") ? [path] : [];
    });
}

const name = (path: string) => relative(ROOT, path).replaceAll("\\", "/");

function description(path: string): string {
    const value = matter(readFileSync(path, "utf8"), {}).data.description;
    return typeof value === "string" ? value.trim() : "";
}

function unparsable(path: string): string | null {
    try {
        // Passing options turns off gray-matter's cache, so every page is really parsed.
        matter(readFileSync(path, "utf8"), {});
        return null;
    } catch (error) {
        return `${relative(ROOT, path).replaceAll("\\", "/")}: ${(error as Error).message.split("\n")[0]}`;
    }
}

describe("front matter", () => {
    it("finds the pages", () => {
        expect(pages(ROOT).length).toBeGreaterThan(50);
    });

    it("parses as YAML on every page, in every language", () => {
        expect(pages(ROOT).map(unparsable).filter(Boolean)).toEqual([]);
    });

    // A page without one is given the docs' own description, so 19 pages in each
    // language shared one and Bing reported them as identical meta descriptions.
    it("gives every page a description of its own, in every language", () => {
        expect(
            pages(ROOT)
                .filter((path) => !description(path))
                .map(name),
        ).toEqual([]);
    });

    it("never gives two pages in one language the same description", () => {
        const seen = new Map<string, string>();
        const repeated: string[] = [];
        for (const path of pages(ROOT)) {
            const text = description(path);
            if (!text) continue;
            const key = `${name(path).match(/^(fr|es|pt|de)\//)?.[1] ?? "en"} ${text}`;
            if (seen.has(key)) repeated.push(`${seen.get(key)} = ${name(path)}`);
            else seen.set(key, name(path));
        }
        expect(repeated).toEqual([]);
    });
});
