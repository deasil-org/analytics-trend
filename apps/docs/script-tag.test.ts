import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import type { DocsLocale } from "./.vitepress/i18n/index.ts";
import { LOCALES, readPage, says } from "./docs-pages.ts";

// The install guide gives one exact tag. A browser refuses the file unless its
// hash matches the tag's integrity value, so a release that changes the file
// without changing the guide would break every site that copied it. These
// tests hash the installed release's own file, the one jsDelivr serves, and
// hold the guide to it, in every language.
const DIR = import.meta.dirname;
const SDK = path.join(DIR, "node_modules", "@analyticstrend", "web");
const { version } = JSON.parse(readFileSync(path.join(SDK, "package.json"), "utf8")) as {
    version: string;
};
const script = readFileSync(path.join(SDK, "dist", "script.js"));

const WORDING: Record<DocsLocale, { jsDelivrSees: string; hostIt: string; noRemoteCode: string }> =
    {
        en: {
            jsDelivrSees: "jsDelivr sees",
            hostIt: "Host it yourself",
            noRemoteCode: "Manifest V3 forbids remote code",
        },
        fr: {
            jsDelivrSees: "Ce que voit jsDelivr",
            hostIt: "L’héberger vous-même",
            noRemoteCode: "Manifest V3 interdit le code distant",
        },
        es: {
            jsDelivrSees: "Lo que ve jsDelivr",
            hostIt: "Alojarlo tú mismo",
            noRemoteCode: "Manifest V3 prohíbe el código remoto",
        },
        pt: {
            jsDelivrSees: "O que o jsDelivr vê",
            hostIt: "Hospede você mesmo",
            noRemoteCode: "Manifest V3 proíbe código remoto",
        },
        de: {
            jsDelivrSees: "Was jsDelivr sieht",
            hostIt: "Selbst hosten",
            noRemoteCode: "Manifest V3 verbietet entfernten Code",
        },
    };

describe.each(LOCALES)("the script tag in the install guide, in %s", (locale) => {
    const guide = readPage(locale, "guide/install-web.md");
    const words = WORDING[locale];

    it("names the current release from jsDelivr", () => {
        expect(guide).toContain(
            `https://cdn.jsdelivr.net/npm/@analyticstrend/web@${version}/dist/script.js`,
        );
    });

    it("carries the integrity hash of exactly that build", () => {
        const hash = createHash("sha384").update(script).digest("base64");
        expect(guide).toContain(`integrity="sha384-${hash}"`);
    });

    it("says what jsDelivr sees, how to host it yourself, and that extensions cannot use it", () => {
        expect(guide).toMatch(says(words.jsDelivrSees));
        expect(guide).toMatch(says(words.hostIt));
        expect(guide).toMatch(says(words.noRemoteCode));
    });
});

// The home page and Setup show the same tag, from one module, so it is held
// to the same release.
const tag = readFileSync(path.join(DIR, "..", "web", "app", "lib", "script-tag.ts"), "utf8");

describe("the script tag the home page and Setup show", () => {
    it("names the current release and carries the hash of exactly that build", () => {
        const hash = createHash("sha384").update(script).digest("base64");
        expect(tag).toContain(
            `https://cdn.jsdelivr.net/npm/@analyticstrend/web@${version}/dist/script.js`,
        );
        expect(tag).toContain(`"sha384-${hash}"`);
    });
});

describe.each(LOCALES)("the web SDK reference in %s", (locale) => {
    const reference = readPage(locale, "reference/web-sdk.md");

    it("lists every attribute the script reads", () => {
        for (const attribute of [
            "data-write-key",
            "data-endpoint",
            "data-auto-capture",
            "data-respect-gpc",
            "data-clear-on-gpc",
            "data-page-views",
            "data-outbound-links",
            "data-file-downloads",
            "data-contact-links",
        ]) {
            expect(reference, attribute).toContain(`\`${attribute}`);
        }
    });

    it("lists every init option, and every event and property the link options send", () => {
        for (const option of ["pageViews", "outboundLinks", "fileDownloads", "contactLinks"]) {
            expect(reference, option).toContain(`\`${option}\``);
        }
        for (const name of [
            "outbound_click",
            "file_download",
            "email_click",
            "phone_click",
            "$host",
            "$file",
        ]) {
            expect(reference, name).toContain(name);
        }
    });
});
