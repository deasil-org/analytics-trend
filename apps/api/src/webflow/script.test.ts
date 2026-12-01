import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { WEBFLOW_SCRIPT } from "./script.ts";

// The script Webflow loads is the one Setup and the guides give, so a release
// that moves one and forgets the other fails here.
describe("the script registered with Webflow", () => {
    it("registers the same script the setup tab gives", () => {
        const tag = readFileSync(
            path.join(import.meta.dirname, "../../../web/app/lib/script-tag.ts"),
            "utf8",
        );
        expect(tag).toContain(`SCRIPT_SRC = "${WEBFLOW_SCRIPT.src}"`);
        expect(tag.replace(/=\s+"/g, '= "')).toContain(
            `SCRIPT_INTEGRITY = "${WEBFLOW_SCRIPT.integrity}"`,
        );
        expect(WEBFLOW_SCRIPT.src).toContain(`@analyticstrend/web@${WEBFLOW_SCRIPT.version}/`);
        expect(WEBFLOW_SCRIPT.displayName).toMatch(/^[A-Za-z0-9]{1,50}$/);
    });
});
