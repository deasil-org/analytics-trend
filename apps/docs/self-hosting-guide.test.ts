import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { hasHeading, LOCALES, localePrefix, readPage } from "./docs-pages.ts";

// The guide a stranger follows to run their own copy, held to the files it
// describes: a setting .env.example lists and the guide leaves out is one a
// self-hoster meets with no explanation, in any of the five languages.

const ROOT = path.join(import.meta.dirname, "..", "..");
const ENV_EXAMPLE = readFileSync(path.join(ROOT, ".env.example"), "utf8");
const SETTINGS = [...ENV_EXAMPLE.matchAll(/^([A-Z][A-Z0-9_]*)=/gm)].map((match) => match[1]!);
const TERMS_URL = /SELF_HOSTING_TERMS_URL = "([^"]+)"/.exec(
    readFileSync(path.join(ROOT, "apps/api/src/startup-checks.ts"), "utf8"),
)![1]!;

describe.each(LOCALES)("the self-hosting guide in %s", (locale) => {
    const guide = readPage(locale, "guide/self-hosting.md");
    const terms = TERMS_URL.replace(
        "analyticstrend.com/",
        `analyticstrend.com${localePrefix(locale)}/`,
    );

    it("documents every setting .env.example lists, in every language", () => {
        expect(SETTINGS.length).toBeGreaterThan(15);
        expect(SETTINGS.filter((name) => !guide.includes(`\`${name}\``))).toEqual([]);
    });

    it("names every required setting the API refuses to start without", () => {
        for (const name of ["APP_URL", "MAIL_FROM", "ORGANISATION_NAME", "ACCEPT_TERMS"])
            expect(guide).toContain(`\`${name}\``);
        expect(guide).toContain(terms);
    });

    it("starts from a release tag with the self-hosted compose file", () => {
        expect(guide).toContain(
            "git clone --branch v1.0.0 https://github.com/deasil-org/analytics-trend.git",
        );
        expect(guide).toContain("docker compose -f docker-compose.selfhost.yml up -d");
    });

    it("covers the first sign-in, branding, email, backups and upgrading", () => {
        for (const id of ["first-sign-in", "branding", "email", "backups", "upgrading", "terms"])
            expect(hasHeading(guide, id), id).toBe(true);
    });

    it("links the AGPL, the name-and-logo policy and the self-hosting terms", () => {
        expect(guide).toContain(
            "https://github.com/deasil-org/analytics-trend/blob/master/LICENSE",
        );
        expect(guide).toContain(
            "https://github.com/deasil-org/analytics-trend/blob/master/TRADEMARKS.md",
        );
        expect(guide).toContain(terms);
    });
});
