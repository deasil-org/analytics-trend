import { describe, expect, it } from "vitest";
import { signupMode } from "./signup-mode.ts";

describe("signupMode", () => {
    it("is open only when SIGNUP says open", () => {
        expect(signupMode({ SIGNUP: "open" })).toBe("open");
        expect(signupMode({ SIGNUP: " Open " })).toBe("open");
    });

    // A self-hosted install stays closed until its operator opens it, so a typo
    // or a missing value never opens the doors by accident.
    it("is invite when unset, invite, or anything else", () => {
        expect(signupMode({})).toBe("invite");
        expect(signupMode({ SIGNUP: "invite" })).toBe("invite");
        expect(signupMode({ SIGNUP: "yes" })).toBe("invite");
    });
});
