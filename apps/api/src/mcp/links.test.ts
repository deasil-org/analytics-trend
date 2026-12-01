import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { breakdownLink, dashboardLink, type Section } from "./links.ts";

const APP = "https://analyticstrend.com";
const P = `${APP}/projects/p1`;

describe("breakdownLink", () => {
    it.each([
        ["pages", `${P}/pages`],
        ["entry_pages", `${P}/pages?view=entry`],
        ["screens", `${P}/screens`],
        ["first_screens", `${P}/screens?view=first`],
        ["channel", `${P}/sources?dimension=channel`],
        ["source", `${P}/sources?dimension=source`],
        ["medium", `${P}/sources?dimension=medium`],
        ["campaign", `${P}/sources?dimension=campaign`],
        ["content", `${P}/sources?dimension=content`],
        ["term", `${P}/sources?dimension=term`],
        ["referrer", `${P}/referrals`],
        ["country", `${P}/locations`],
        ["region", `${P}/locations`],
        ["language", `${P}/locations?view=language`],
        ["browser", `${P}/devices?view=browser`],
        ["os", `${P}/devices?view=os`],
        ["device", `${P}/devices?view=device`],
        ["version", `${P}/versions`],
        ["something_new", P],
    ])("%s", (by, url) => {
        expect(breakdownLink(APP, { projectId: "p1", by })).toBe(url);
    });

    it("repeats filters and leaves out what was not asked", () => {
        expect(
            dashboardLink(APP, "p1", "goals", { filter: ["a:1", "b:2"], range: undefined }),
        ).toBe(`${P}/goals?filter=a%3A1&filter=b%3A2`);
        expect(dashboardLink(APP, "p1", "")).toBe(P);
        expect(
            breakdownLink(APP, {
                projectId: "p1",
                by: "medium",
                range: "7",
                filters: ["country:CA", "browser:Firefox"],
                goalId: "g1",
            }),
        ).toBe(
            `${P}/sources?dimension=medium&range=7&filter=country%3ACA&filter=browser%3AFirefox&goal=g1`,
        );
    });
});

it("links only to pages the web app has", () => {
    const routes = readFileSync(new URL("../../../web/app/routes.ts", import.meta.url), "utf8");
    const sections: Exclude<Section, "">[] = [
        "pages",
        "sources",
        "referrals",
        "goals",
        "funnels",
        "journeys",
        "events",
        "locations",
        "devices",
        "versions",
        "screens",
        "retention",
        "setup",
    ];
    for (const section of sections) expect(routes).toContain(`"projects/:projectId/${section}"`);
});
