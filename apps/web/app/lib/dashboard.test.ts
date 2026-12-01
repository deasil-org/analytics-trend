import { describe, expect, it } from "vitest";
import { countryName, projectHealth, projectHref, timeAgo } from "./dashboard.ts";
import { allMessages } from "../i18n/messages.server.ts";
import { createTranslator } from "../i18n/react.tsx";

const EN = createTranslator("en", allMessages("en"), "dashboard");

const NOW = "2026-09-21T12:00:00.000Z";
const ago = (ms: number) => new Date(Date.parse(NOW) - ms).toISOString();

describe("timeAgo", () => {
    it("reads like a person would say it", () => {
        expect(timeAgo(ago(10_000), NOW, EN)).toBe("just now");
        expect(timeAgo(ago(3 * 60_000), NOW, EN)).toBe("3 min ago");
        expect(timeAgo(ago(5 * 3_600_000), NOW, EN)).toBe("5 h ago");
        expect(timeAgo(ago(26 * 3_600_000), NOW, EN)).toBe("yesterday");
        expect(timeAgo(ago(4 * 86_400_000), NOW, EN)).toBe("4 days ago");
    });

    it("never says something happened in the future", () => {
        // A client clock slightly ahead of the server's is ordinary.
        expect(timeAgo("2026-09-21T12:00:30.000Z", NOW, EN)).toBe("just now");
    });
});

describe("projectHealth", () => {
    it("tells waiting, live and quiet apart", () => {
        // Three states because they call for three different actions: finish
        // the install, nothing, or find out what stopped.
        expect(projectHealth({ lastEventAt: null }, NOW, EN).state).toBe("waiting");
        expect(projectHealth({ lastEventAt: ago(60_000) }, NOW, EN).state).toBe("live");
        expect(projectHealth({ lastEventAt: ago(3 * 86_400_000) }, NOW, EN)).toEqual({
            state: "quiet",
            label: "Quiet · last event 3 days ago",
        });
    });
});

describe("projectHref", () => {
    it("puts the overview at the project's own address", () => {
        expect(projectHref("p1")).toBe("/projects/p1");
        expect(projectHref("p1", "events")).toBe("/projects/p1/events");
    });
});

describe("countryName", () => {
    it("names a country from its code, and keeps an unknown code as it is", () => {
        expect(countryName("CA", "en")).toBe("Canada");
        expect(countryName("ZZZ", "en")).toBe("ZZZ");
    });
});

describe("kinds of project", () => {
    it("names each kind, and calls an app's people users", async () => {
        const { kindLabel, peopleWord } = await import("./dashboard.ts");
        expect(["web", "extension", "app"].map((kind) => kindLabel(kind as "web", EN))).toEqual([
            "Website",
            "Browser extension",
            "App",
        ]);
        expect(peopleWord("app", EN)).toBe("users");
    });
});

describe("historyStart", () => {
    it("is the first imported day when earlier, else the creation day", async () => {
        const { historyStart } = await import("./dashboard.ts");
        expect(
            historyStart({
                createdAt: "2026-01-05T08:00:00.000Z",
                historyFrom: "2023-04-01T00:00:00.000Z",
            }),
        ).toBe("2023-04-01T00:00:00.000Z");
        expect(historyStart({ createdAt: "2026-01-05T08:00:00.000Z" })).toBe(
            "2026-01-05T08:00:00.000Z",
        );
    });
});
