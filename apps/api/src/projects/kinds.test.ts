import { describe, expect, it } from "vitest";
import {
    countsInstalls,
    installsLabel,
    kindLabel,
    kindWord,
    peopleOf,
    PROJECT_KINDS,
} from "./kinds.ts";

// The three kinds of project, and the words each is shown with.
describe("project kinds", () => {
    it("are a website, a browser extension and an app", () => {
        expect(PROJECT_KINDS).toEqual(["web", "extension", "app"]);
        expect(PROJECT_KINDS.map(kindLabel)).toEqual(["Website", "Browser extension", "App"]);
        expect(PROJECT_KINDS.map(kindWord)).toEqual(["website", "browser extension", "app"]);
    });

    it("count visitors on a website, and users with installs everywhere else", () => {
        expect(PROJECT_KINDS.map(peopleOf)).toEqual(["visitors", "users", "users"]);
        expect(PROJECT_KINDS.map(countsInstalls)).toEqual([false, true, true]);
        expect(PROJECT_KINDS.map(installsLabel)).toEqual([
            "Installs",
            "Installs",
            "Installs (first opens)",
        ]);
    });
});
