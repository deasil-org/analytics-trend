import { describe, expect, it } from "vitest";
import { SCRIPT_INTEGRITY, SCRIPT_SRC, scriptTag } from "./script-tag.ts";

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
