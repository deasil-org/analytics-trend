import { afterEach, describe, expect, it } from "vitest";
import { isEntrypoint } from "./cli.ts";

const ORIGINAL = process.argv[1];

afterEach(() => {
    process.argv[1] = ORIGINAL as string;
});

describe("isEntrypoint", () => {
    it("matches when run as TypeScript source, as in development", () => {
        process.argv[1] = "/app/apps/api/src/accounts/invites.ts";

        expect(isEntrypoint("/app/apps/api/src/accounts/invites.ts")).toBe(true);
    });

    it("matches when run as compiled JavaScript, as in the container", () => {
        // This is the case the original suffix check missed. The container runs
        // the built file, the guard never matched, and the command exited zero
        // having done nothing — no error for an operator to go on.
        process.argv[1] = "/app/apps/api/dist/accounts/invites.js";

        expect(isEntrypoint("/app/apps/api/dist/accounts/invites.js")).toBe(true);
    });

    it("matches across the source and build layouts", () => {
        process.argv[1] = "/app/apps/api/dist/accounts/invites.js";

        expect(isEntrypoint("/app/apps/api/src/accounts/invites.ts")).toBe(true);
    });

    it("does not match a different module that was merely imported", () => {
        process.argv[1] = "/app/apps/api/dist/index.js";

        expect(isEntrypoint("/app/apps/api/dist/accounts/invites.js")).toBe(false);
    });

    it("does not match a filename that merely ends the same way", () => {
        // A plain suffix check would treat this as the entrypoint and run the CLI
        // as a side effect of an unrelated script.
        process.argv[1] = "/opt/tools/my-invites.js";

        expect(isEntrypoint("/app/apps/api/dist/accounts/invites.js")).toBe(false);
    });

    it("handles Windows paths, since development happens on one", () => {
        process.argv[1] = "C:\\repo\\apps\\api\\src\\accounts\\invites.ts";

        expect(isEntrypoint("/app/apps/api/dist/accounts/invites.js")).toBe(true);
    });

    it("is false when Node was given no script at all", () => {
        delete process.argv[1];

        expect(isEntrypoint("/app/apps/api/dist/accounts/invites.js")).toBe(false);
    });
});
