import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { withoutLibraryExclusion } from "./legacy-containment.ts";

// A form control the stylesheet does not name is drawn by the browser: a grey
// box in dark mode, a system font, a chevron of the platform's choosing. Every
// control the app renders is named in base.css, so a new kind cannot ship
// unstyled.
const APP = join(import.meta.dirname, "..");
const css = readFileSync(join(import.meta.dirname, "base.css"), "utf8");

function files(dir: string): string[] {
    return readdirSync(dir).flatMap((name) => {
        const path = join(dir, name);
        if (statSync(path).isDirectory()) return files(path);
        return name.endsWith(".tsx") &&
            !name.endsWith(".test.tsx") &&
            !name.endsWith(".stories.tsx")
            ? [path]
            : [];
    });
}

const source = files(APP)
    .map((path) => readFileSync(path, "utf8"))
    .join("\n");
const inputTypes = new Set(
    [...source.matchAll(/<input\b[^>]*?\btype="([a-z-]+)"/g)].map((match) => match[1]!),
);
inputTypes.delete("hidden");

// The declarations of every rule naming the selector on its own, unscoped: a
// rule for `.checkbox input[type="checkbox"]` leaves every other checkbox to
// the browser, so it does not count. Each rule steps aside for an element the
// component library draws (legacy-containment.ts); that is read through here.
function ruleFor(selector: string): string {
    return [...css.replace(/\/\*[\s\S]*?\*\//g, "").matchAll(/([^{}]+)\{([^{}]*)\}/g)]
        .filter(([, selectors]) =>
            selectors!.split(",").some((each) => withoutLibraryExclusion(each.trim()) === selector),
        )
        .map(([, , body]) => body)
        .join("\n");
}

describe("form controls", () => {
    it("finds the controls it checks", () => {
        // Fewer as the screens move to the component library, which draws its own
        // and styles them in its own layers.
        expect(inputTypes.size).toBeGreaterThan(0);
    });

    it.each([...inputTypes].map((type) => [type]))('styles input[type="%s"]', (type) => {
        expect(ruleFor(`input[type="${type}"]`)).toMatch(/\S/);
    });

    it("styles text areas like the other text fields", () => {
        const rule = ruleFor("textarea");
        expect(rule).toMatch(/background:\s*var\(--surface\)/);
        expect(rule).toMatch(/border:\s*1px solid var\(--border-strong\)/);
    });

    it("draws the select's chevron itself, in a token colour", () => {
        const rule = ruleFor("select");
        expect(rule).toMatch(/appearance:\s*none/);
        expect(rule).toMatch(/background-image:[^;]*var\(--text-muted\)/);
    });
});
