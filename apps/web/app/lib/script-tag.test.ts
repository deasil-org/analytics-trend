import { describe, expect, it } from "vitest";
import { SCRIPT_INTEGRITY, SCRIPT_SRC, scriptTag } from "./script-tag.ts";
import { snippetFor } from "../components/install-snippet.tsx";

describe("scriptTag", () => {
    it("is the released file, pinned by its integrity hash, with the key in it", () => {
        const tag = scriptTag("wk_test");
        expect(tag).toContain(`src="${SCRIPT_SRC}"`);
        expect(tag).toContain(`integrity="${SCRIPT_INTEGRITY}"`);
        expect(tag).toContain(`data-write-key="wk_test"`);
        expect(tag).toContain('crossorigin="anonymous"');
        expect(SCRIPT_SRC).toMatch(
            /^https:\/\/cdn\.jsdelivr\.net\/npm\/@analyticstrend\/web@\d+\.\d+\.\d+\/dist\/script\.js$/,
        );
        expect(SCRIPT_INTEGRITY).toMatch(/^sha384-[A-Za-z0-9+/]{64}$/);
    });
});

describe("the snippets and the Storage setting", () => {
    it("the snippet says data-storage on only when storage is on", () => {
        expect(scriptTag("wk_test")).not.toContain("data-storage");
        expect(scriptTag("wk_test", null, false)).not.toContain("data-storage");
        expect(scriptTag("wk_test", null, true)).toContain(`data-storage="on"`);
        expect(scriptTag("wk_test", "https://stats.example.com", true)).toContain(
            `data-storage="on"`,
        );
    });

    it("the npm snippet says storage on only when storage is on", () => {
        expect(snippetFor("web", "wk_test")).not.toContain("storage");
        expect(snippetFor("web", "wk_test", null, true)).toContain(`storage: "on"`);
        expect(snippetFor("web", "wk_test", "https://stats.example.com", true)).toContain(
            `storage: "on"`,
        );
        // An extension keeps its ID in its own storage: no setting.
        expect(snippetFor("extension", "wk_test", null, true)).not.toContain(`storage: "on"`);
    });
});
