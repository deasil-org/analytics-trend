import { describe, expect, it } from "vitest";
import type { DocsLocale } from "./.vitepress/i18n/index.ts";
import { guideSidebar } from "./.vitepress/locales.ts";
import * as sdk from "@analyticstrend/extension";
import { LOCALES, localePrefix, readPage, says } from "./docs-pages.ts";

// The framework guides are copied by developers line by line, so every name
// they import has to exist, and every Firefox block has to match the Firefox
// guide's. The provider lives in the public repository, whose own
// tests hold its API; its one export is listed here. Every language's guides
// carry the same code.
const PROVIDER_EXPORTS = ["analyticsTrend"];
const FRAMEWORK_GUIDES = ["install-wxt.md", "install-plasmo.md", "install-crxjs.md"];

const USING_A_FRAMEWORK: Record<DocsLocale, string> = {
    en: "Using a framework?",
    fr: "Vous utilisez un framework ?",
    es: "¿Usas un framework?",
    pt: "Usa um framework?",
    de: "Sie nutzen ein Framework?",
};

function namesImportedFrom(text: string, from: string): string[] {
    const pattern = new RegExp(
        `import\\s*\\{([^}]*)\\}\\s*from\\s*"${from.replace("/", "\\/")}"`,
        "g",
    );
    return [...text.matchAll(pattern)].flatMap((match) =>
        match[1]!
            .split(",")
            .map((name) => name.trim().replace(/^type\s+/, ""))
            .filter(Boolean),
    );
}

function firefoxBlock(text: string) {
    const at = text.indexOf("data_collection_permissions");
    const after = text.slice(at);
    const list = (key: string) =>
        JSON.parse(new RegExp(`"?${key}"?:\\s*(\\[[^\\]]*\\])`).exec(after)![1]!) as string[];
    return { required: list("required"), optional: list("optional").sort() };
}

describe.each(
    LOCALES.flatMap((locale) => FRAMEWORK_GUIDES.map((guide) => [locale, guide] as const)),
)("%s %s", (locale, guide) => {
    const read = (name: string) => readPage(locale, `guide/${name}`);
    const text = read(guide);

    it("imports only names the SDK and the provider export", () => {
        for (const name of namesImportedFrom(text, "@analyticstrend/extension"))
            expect(Object.keys(sdk)).toContain(name);
        for (const name of namesImportedFrom(text, "@analyticstrend/wxt-analytics"))
            expect(PROVIDER_EXPORTS).toContain(name);
    });

    it("declares the same Firefox block as the Firefox guide", () => {
        expect(firefoxBlock(text)).toEqual(firefoxBlock(read("install-firefox.md")));
        // TypeScript in some guides, JSON in others.
        expect(text).toMatch(/"?strict_min_version"?:\s*"140\.0"/);
    });

    it("links to its project in the public repository", () => {
        expect(text).toContain(
            "https://github.com/deasil-org/analytics-trend-integrations/tree/main/",
        );
    });
});

describe.each(LOCALES)("in %s", (locale) => {
    const read = (name: string) => readPage(locale, `guide/${name}`);
    const p = localePrefix(locale);

    it("lists every framework guide in the sidebar", () => {
        const linked = guideSidebar(locale).flatMap((group) =>
            group.items!.map((item) => item.link!),
        );
        for (const guide of FRAMEWORK_GUIDES)
            expect(linked).toContain(`${p}/guide/${guide.replace(".md", "")}`);
    });

    it.each(["install-chrome.md", "install-firefox.md"])(
        "%s points framework users to their guide",
        (guide) => {
            const text = read(guide);
            expect(text).toMatch(says(USING_A_FRAMEWORK[locale]));
            expect(text).toContain(`${p}/guide/install-wxt`);
        },
    );

    it("the Firefox guide asks for Firefox 140, which the data-collection block needs", () => {
        expect(read("install-firefox.md")).toContain('"strict_min_version": "140.0"');
    });

    it("the Firefox guide links to the plain example in the public repository", () => {
        const text = read("install-firefox.md");
        expect(text).toContain(
            "https://github.com/deasil-org/analytics-trend-integrations/tree/main/examples/plain",
        );
        expect(text).not.toContain("packages/example-extension");
    });
});
