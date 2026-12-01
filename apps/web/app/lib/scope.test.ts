import { describe, expect, it } from "vitest";
import {
    addFilter,
    apiQuery,
    boundsFor,
    filterLabel,
    valueLabel,
    previousTitle,
    rangeDays,
    rangePhrase,
    rangeTitle,
    readScope,
    removeFilter,
    scopeParams,
    withScope,
    type Scope,
} from "./scope.ts";
import { allMessages } from "../i18n/messages.server.ts";
import { createTranslator } from "../i18n/react.tsx";

const EN = createTranslator("en", allMessages("en"), "dashboard");

const BOUNDS = boundsFor({ createdAt: "2026-01-05T08:00:00.000Z" }, "2026-09-20T15:00:00.000Z");
const read = (search: string) =>
    readScope(new URL(`https://analyticstrend.com/projects/p/locations${search}`), BOUNDS);
const THIRTY: Scope = { range: { kind: "preset", days: 30 }, filters: [] };

describe("readScope", () => {
    it("defaults to 30 days and no filters", () => {
        expect(read("")).toEqual(THIRTY);
    });

    it("reads every preset and all time", () => {
        for (const days of [7, 30, 90, 365] as const) {
            expect(read(`?range=${days}`).range).toEqual({ kind: "preset", days });
        }
        expect(read("?range=all").range).toEqual({ kind: "all" });
    });

    it("reads a custom range, which wins over a preset", () => {
        expect(read("?range=7&from=2026-08-01&to=2026-08-31").range).toEqual({
            kind: "custom",
            from: "2026-08-01",
            to: "2026-08-31",
        });
    });

    it("falls back to the preset, then to 30 days, when a custom range cannot be used", () => {
        expect(read("?range=7&from=2026-08-31&to=2026-08-01").range).toEqual({
            kind: "preset",
            days: 7,
        });
        expect(read("?from=2026-01-04&to=2026-01-10").range).toEqual({ kind: "preset", days: 30 });
        expect(read("?from=2026-09-01&to=2026-09-21").range).toEqual({ kind: "preset", days: 30 });
        expect(read("?from=2026-09-01").range).toEqual({ kind: "preset", days: 30 });
        expect(read("?from=2026-02-30&to=2026-03-02").range).toEqual({ kind: "preset", days: 30 });
        expect(read("?range=12").range).toEqual({ kind: "preset", days: 30 });
    });

    it("reads filters as a dimension and everything after the first colon", () => {
        expect(
            read("?filter=browser:Chrome&filter=campaign:spring:2026&filter=country:CA").filters,
        ).toEqual([
            { dimension: "country", value: "CA" },
            { dimension: "browser", value: "Chrome" },
            { dimension: "campaign", value: "spring:2026" },
        ]);
    });

    it("drops what it cannot use, keeping the first of two filters on one dimension", () => {
        const long = "x".repeat(201);
        expect(
            read(
                `?filter=city:Toronto&filter=country:&filter=country:CA&filter=country:US&filter=source:${long}&filter=os:(not set)&filter=channel:(not set)`,
            ).filters,
        ).toEqual([
            { dimension: "country", value: "CA" },
            { dimension: "channel", value: "(not set)" },
        ]);
    });

    it("drops a region without its country", () => {
        expect(read("?filter=region:Ontario").filters).toEqual([]);
        expect(read("?filter=region:Ontario&filter=country:CA").filters).toEqual([
            { dimension: "country", value: "CA" },
            { dimension: "region", value: "Ontario" },
        ]);
    });
});

describe("entry pages and referring sites", () => {
    it("reads them as filters and names them in words", () => {
        const scope = readScope(
            new URL("http://x/p?filter=entry:/pricing&filter=referrer:www.reddit.com"),
            BOUNDS,
        );
        expect(scope.filters.map((filter) => filterLabel(filter, EN))).toEqual([
            "Entry page: /pricing",
            "Referring site: reddit.com",
        ]);
    });
});

describe("the tagged link's other tags", () => {
    // Sources groups and filters by each.
    it("reads them as filters and names them in words", () => {
        const scope = readScope(
            new URL("http://x/p?filter=medium:email&filter=content:header&filter=term:soup"),
            BOUNDS,
        );
        expect(scope.filters.map((filter) => filterLabel(filter, EN))).toEqual([
            "Medium: email",
            "Content: header",
            "Term: soup",
        ]);
    });
});

describe("writing scopes", () => {
    const scopes: Scope[] = [
        THIRTY,
        { range: { kind: "preset", days: 365 }, filters: [] },
        { range: { kind: "all" }, filters: [{ dimension: "source", value: "o'brien%&x" }] },
        {
            range: { kind: "custom", from: "2026-08-01", to: "2026-08-31" },
            filters: [
                { dimension: "country", value: "CA" },
                { dimension: "region", value: "Ontario" },
                { dimension: "campaign", value: "a:b" },
            ],
        },
    ];

    it("reads back every scope it writes", () => {
        for (const scope of scopes) expect(read(`?${scopeParams(scope)}`)).toEqual(scope);
    });

    it("writes the range first, then the filters in dimension order", () => {
        const scope: Scope = {
            range: { kind: "preset", days: 7 },
            filters: [
                { dimension: "browser", value: "Chrome" },
                { dimension: "country", value: "CA" },
            ],
        };
        expect(scopeParams(scope).toString()).toBe(
            "range=7&filter=country%3ACA&filter=browser%3AChrome",
        );
    });

    it("leaves the default out, so a plain link stays plain", () => {
        expect(withScope("/projects/p/devices", THIRTY)).toBe("/projects/p/devices");
        expect(withScope("/projects/p/devices", THIRTY, { view: "os" })).toBe(
            "/projects/p/devices?view=os",
        );
        expect(
            withScope("/projects/p/devices", { ...THIRTY, range: { kind: "all" } }, { view: "os" }),
        ).toBe("/projects/p/devices?range=all&view=os");
    });

    it("never writes a parameter the web SDK reads as a visit's source", () => {
        const scope: Scope = {
            range: { kind: "preset", days: 7 },
            filters: [
                { dimension: "source", value: "google" },
                { dimension: "campaign", value: "spring" },
            ],
        };
        const params = new URLSearchParams(withScope("/x", scope).split("?")[1]);
        for (const name of params.keys()) expect(name).not.toMatch(/^(source|ref|utm_)/);
    });

    it("sends the API the same scope, with the range always named", () => {
        expect(apiQuery(THIRTY)).toBe("range=30");
        expect(
            apiQuery({
                range: { kind: "custom", from: "2026-08-01", to: "2026-08-31" },
                filters: [{ dimension: "os", value: "iOS" }],
            }),
        ).toBe("from=2026-08-01&to=2026-08-31&filter=os%3AiOS");
    });
});

describe("changing filters", () => {
    it("adds a filter, replacing one on the same dimension", () => {
        const one = addFilter(THIRTY, { dimension: "country", value: "CA" });
        expect(addFilter(one, { dimension: "country", value: "US" }).filters).toEqual([
            { dimension: "country", value: "US" },
        ]);
    });

    it("removes the region with its country", () => {
        const scope = addFilter(addFilter(THIRTY, { dimension: "country", value: "CA" }), {
            dimension: "region",
            value: "Ontario",
        });
        expect(removeFilter(scope, "country").filters).toEqual([]);
        expect(removeFilter(scope, "region").filters).toEqual([
            { dimension: "country", value: "CA" },
        ]);
    });
});

describe("describing scopes", () => {
    it("names each range", () => {
        expect(rangeTitle(THIRTY, EN)).toBe("Last 30 days");
        expect(rangeTitle({ range: { kind: "preset", days: 365 }, filters: [] }, EN)).toBe(
            "Last 12 months",
        );
        expect(rangeTitle({ range: { kind: "all" }, filters: [] }, EN)).toBe("All time");
        expect(
            rangeTitle(
                { range: { kind: "custom", from: "2026-08-01", to: "2026-08-31" }, filters: [] },
                EN,
            ),
        ).toBe("Aug 1 – Aug 31, 2026");
        expect(
            rangeTitle(
                { range: { kind: "custom", from: "2025-12-15", to: "2026-01-10" }, filters: [] },
                EN,
            ),
        ).toBe("Dec 15, 2025 – Jan 10, 2026");
        expect(
            rangeTitle(
                { range: { kind: "custom", from: "2026-09-20", to: "2026-09-20" }, filters: [] },
                EN,
            ),
        ).toBe("Sep 20, 2026");
    });

    it("names the period each change is measured against, and none for all time", () => {
        expect(previousTitle(THIRTY, EN)).toBe("previous 30 days");
        expect(previousTitle({ range: { kind: "preset", days: 365 }, filters: [] }, EN)).toBe(
            "previous 12 months",
        );
        expect(
            previousTitle(
                { range: { kind: "custom", from: "2026-08-01", to: "2026-08-31" }, filters: [] },
                EN,
            ),
        ).toBe("previous 31 days");
        expect(
            previousTitle(
                { range: { kind: "custom", from: "2026-09-20", to: "2026-09-20" }, filters: [] },
                EN,
            ),
        ).toBe("previous day");
        expect(previousTitle({ range: { kind: "all" }, filters: [] }, EN)).toBeNull();
    });

    it("gives each range's first and last days", () => {
        expect(rangeDays(THIRTY, BOUNDS)).toEqual({ from: "2026-08-22", to: "2026-09-20" });
        expect(rangeDays({ range: { kind: "all" }, filters: [] }, BOUNDS)).toEqual({
            from: "2026-01-05",
            to: "2026-09-20",
        });
    });

    it("labels filters in words", () => {
        expect(filterLabel({ dimension: "country", value: "CA" }, EN)).toBe("Country: Canada");
        expect(filterLabel({ dimension: "device", value: "mobile" }, EN)).toBe(
            "Device type: Mobile",
        );
        expect(filterLabel({ dimension: "os", value: "macOS" }, EN)).toBe("OS: macOS");
    });

    // A version is shown as sent, and survives a URL whatever it holds.
    // An app's entry is its first screen.
    it("names an app's entry filter as its first screen", () => {
        expect(filterLabel({ dimension: "entry", value: "Onboarding" }, EN, "app")).toBe(
            "First screen: Onboarding",
        );
        expect(filterLabel({ dimension: "entry", value: "/pricing" }, EN, "web")).toBe(
            "Entry page: /pricing",
        );
        expect(filterLabel({ dimension: "entry", value: "/pricing" }, EN)).toBe(
            "Entry page: /pricing",
        );
    });

    it("names a version filter as sent, and keeps a plus through the URL", () => {
        expect(filterLabel({ dimension: "version", value: "2.4.0" }, EN)).toBe("Version: 2.4.0");
        const url = new URL(
            `http://localhost${withScope("/projects/p/versions", { range: { kind: "preset", days: 7 }, filters: [{ dimension: "version", value: "2.4.0+build.5" }] })}`,
        );
        expect(readScope(url, { first: "2026-09-01", today: "2026-09-21" }).filters).toEqual([
            { dimension: "version", value: "2.4.0+build.5" },
        ]);
    });

    it("names a language filter in words, and falls back to the code", () => {
        expect(filterLabel({ dimension: "language", value: "pt" }, EN)).toBe(
            "Language: Portuguese",
        );
        expect(valueLabel({ dimension: "language", value: "fil" }, EN)).toBe("Filipino");
        expect(valueLabel({ dimension: "language", value: "qq" }, EN)).toBe("qq");
    });

    it("puts each range in a sentence", () => {
        expect(rangePhrase(THIRTY, EN)).toBe("in the last 30 days");
        expect(rangePhrase({ range: { kind: "all" }, filters: [] }, EN)).toBe("so far");
        expect(
            rangePhrase(
                { range: { kind: "custom", from: "2026-08-01", to: "2026-08-31" }, filters: [] },
                EN,
            ),
        ).toBe("between Aug 1 and Aug 31, 2026");
        expect(
            rangePhrase(
                { range: { kind: "custom", from: "2026-09-20", to: "2026-09-20" }, filters: [] },
                EN,
            ),
        ).toBe("on Sep 20, 2026");
    });
});

describe("a project with imported history", () => {
    it("lets ranges reach back to its first imported day", () => {
        expect(
            boundsFor(
                { createdAt: "2026-01-05T08:00:00.000Z", historyFrom: "2023-04-01T00:00:00.000Z" },
                "2026-09-20T15:00:00.000Z",
            ),
        ).toEqual({
            first: "2023-04-01",
            today: "2026-09-20",
        });
    });
});
