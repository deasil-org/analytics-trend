import { describe, expect, it } from "vitest";
import { DOCS_LANDING_SCRIPT } from "../../web/app/i18n/landing.ts";
import { THEME_STORAGE_KEY } from "../../web/app/lib/theme.ts";
import config from "./config.ts";
import { SYNC_THEME_SCRIPT } from "./theme-sync.ts";

// Runs the head script against a stand-in localStorage and answers what it
// leaves for VitePress's own pre-paint script to read.
function run(stored: string | null): string | null {
    const store = new Map<string, string>(stored === null ? [] : [[THEME_STORAGE_KEY, stored]]);
    const localStorage = {
        getItem: (key: string) => store.get(key) ?? null,
        setItem: (key: string, value: string) => void store.set(key, value),
    };
    new Function("localStorage", SYNC_THEME_SCRIPT)(localStorage);
    return store.get("vitepress-theme-appearance") ?? null;
}

type Head = [string, Record<string, string>, string?];
const head = (config.head ?? []) as Head[];

describe("the docs' theme", () => {
    it("reads and writes the website's choice", () => {
        expect(config.appearance).toEqual({ storageKey: THEME_STORAGE_KEY });
    });

    it("hands that choice to VitePress's pre-paint script", () => {
        expect(run("dark")).toBe("dark");
        expect(run("light")).toBe("light");
        expect(run(null)).toBe("auto");
        expect(run("auto")).toBe("auto");
    });

    // VitePress appends its own script after the config's head. Only the
    // landing script comes before this one: it may leave the page for the
    // reader's language, and then there is nothing here to draw.
    it("runs before VitePress's own script, after only the landing script", () => {
        const scripts = head.filter(([tag]) => tag === "script");
        expect(scripts.map((entry) => entry[2]).slice(0, 2)).toEqual([
            DOCS_LANDING_SCRIPT,
            SYNC_THEME_SCRIPT,
        ]);
    });

    it("tints the browser's chrome with the website's surfaces, not the retired teal", () => {
        const tints = head.filter(([tag, attrs]) => tag === "meta" && attrs.name === "theme-color");
        expect(tints.map(([, attrs]) => [attrs.content, attrs.media])).toEqual([
            ["#ffffff", "(prefers-color-scheme: light)"],
            ["#111214", "(prefers-color-scheme: dark)"],
        ]);
    });
});
