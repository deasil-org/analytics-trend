// @vitest-environment node
import { readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";

// The rule: a button with words has an edge. The plain look draws a button in
// the colour of what is behind it, so a "Copy", "Revoke" or "Cancel" in it
// reads as stray text and is lost on the page. Only a button that is an icon,
// or an entry in a list that is itself the menu, may be plain.

const app = join(import.meta.dirname, "..");

const PLAIN: { file: string; count: number; why: string }[] = [
    {
        file: "components/item-page.tsx",
        count: 1,
        why: "the row menu's three dots, an icon named by its label",
    },
    { file: "components/marketing-shell.tsx", count: 1, why: "the menu icon" },
    { file: "components/shell.tsx", count: 1, why: "the menu icon" },
    { file: "components/theme-toggle.tsx", count: 1, why: "the moon and sun icon" },
    {
        file: "components/account-switcher.tsx",
        count: 1,
        why: "an account in the switcher's own list",
    },
    {
        file: "components/range-picker.tsx",
        count: 1,
        why: "one of the range presets, drawn as the others are",
    },
];

function sources(dir: string): string[] {
    return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
        const path = join(dir, entry.name);
        if (entry.isDirectory()) return sources(path);
        return entry.name.endsWith(".tsx") && !/\.(test|stories)\.tsx$/.test(entry.name)
            ? [path]
            : [];
    });
}

describe("buttons", () => {
    it("draw a button with words with an edge, never in the page's own colour", () => {
        const found = sources(app)
            .map((path) => ({
                file: relative(app, path).replaceAll("\\", "/"),
                count: (readFileSync(path, "utf8").match(/variant="plain"/g) ?? []).length,
            }))
            .filter((each) => each.count > 0)
            .sort((a, b) => a.file.localeCompare(b.file));
        const allowed = PLAIN.map(({ file, count }) => ({ file, count })).sort((a, b) =>
            a.file.localeCompare(b.file),
        );
        expect(found).toEqual(allowed);
    });
});
