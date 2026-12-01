import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

// Controls side by side share a bottom edge. The library's select carries its
// label above its box, so a row that centres its items centres label and box
// together and drops the box below the buttons and tabs beside it: Sources,
// Journeys and the project header all did, on 2026-11-22.
const APP = join(import.meta.dirname, "..");
const sheet = (path: string) =>
    readFileSync(join(APP, path), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");

/** The declarations of every rule naming exactly this selector, at any depth. */
function ruleFor(css: string, selector: string): string {
    return [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)]
        .filter(([, selectors]) => selectors!.split(",").some((each) => each.trim() === selector))
        .map(([, , body]) => body)
        .join("\n");
}

const base = sheet("styles/base.css");
const dashboard = sheet("styles/dashboard.css");
const charts = sheet("charts/charts.css");

describe("controls side by side", () => {
    it("meet at their bottoms in a report's row of controls", () => {
        expect(ruleFor(base, ".filter-row")).toMatch(/align-items:\s*flex-end/);
        expect(ruleFor(base, ".event-picker")).toMatch(/align-items:\s*flex-end/);
    });

    it("keep the goal picker off the tabs' hairline, and only there", () => {
        // Beside the segmented choices the space would lift the select above them.
        expect(ruleFor(dashboard, "main.workspace .filter-row .event-picker")).toMatch(
            /margin:\s*0;/,
        );
        expect(
            ruleFor(dashboard, "main.workspace .filter-row:has(> .dc-tab-links) .event-picker"),
        ).toMatch(/margin-bottom:\s*var\(--s2\)/);
    });

    it("meet at their bottoms in Journeys' tools, Hide events as tall as Apply", () => {
        expect(ruleFor(charts, ".journey-tools")).toMatch(/align-items:\s*flex-end/);
        expect(ruleFor(charts, ".journey-tools form")).toMatch(/align-items:\s*flex-end/);
        expect(ruleFor(charts, ".journey-hide > summary")).toMatch(
            /min-height:\s*var\(--dc-control-height-md\)/,
        );
    });

    it("start at the top in the project header, so a button lines up with the range and not with its hint", () => {
        expect(ruleFor(dashboard, ".project-header .dc-page-header-actions")).toMatch(
            /align-items:\s*flex-start/,
        );
    });
});

describe("the account switcher", () => {
    it("gives the account's name a line of its own, its tags on the line under it", () => {
        // In one line the tags and the chevron took the sidebar's whole width and
        // the name shrank to a sliver.
        const summary = ruleFor(dashboard, ".account-switcher > summary");
        expect(summary).toMatch(/display:\s*grid/);
        expect(summary).toMatch(/grid-template-columns:\s*minmax\(0,\s*1fr\)\s+auto/);
        expect(ruleFor(dashboard, ".account-switcher-tags")).toMatch(/grid-column:\s*1/);
    });
});

describe("the account menu", () => {
    it("starts every entry at the left, buttons as well as the link", () => {
        // A button centres what it holds (base.css, and the library's Button), so
        // Theme and Sign out sat in the middle under a left-aligned Operator
        // admin, on 2026-11-25. One rule draws the three entries.
        for (const entry of [
            ".you-menu-operator",
            ".you-menu-body .theme-menu .dc-button",
            '.you-menu-body button[type="submit"].you-menu-item',
        ]) {
            expect(ruleFor(dashboard, entry)).toMatch(/justify-content:\s*flex-start/);
        }
    });
});
