// @vitest-environment node
import { describe, expect, it } from "vitest";
import { createDemoPasses, demoPassKey } from "./demo-pass.server.ts";

// The demo's pass: a time and the server's signature on it.
// A person gets one by a press, and only a request that carries one is given
// a demo screen, so a crawler following links takes none of them.

const KEY = Buffer.alloc(32, 7);
const HOUR = 3_600_000;
const DAY = 24 * HOUR;
const AT = Date.UTC(2026, 10, 13, 10, 20);

function passesAt(at = AT, key = KEY) {
    const clock = { at };
    return { clock, passes: createDemoPasses({ key, now: () => clock.at }) };
}

describe("the demo's pass", () => {
    // The same value for everyone asking within the hour: it is no identifier.
    it("gives everyone who asks in the same hour the same pass", () => {
        const { clock, passes } = passesAt();
        const first = passes.issue();
        clock.at = Date.UTC(2026, 10, 13, 10, 59, 59);
        expect(passes.issue()).toBe(first);
        clock.at = Date.UTC(2026, 10, 13, 11, 0);
        expect(passes.issue()).not.toBe(first);
    });

    it("is good for between one and two hours", () => {
        const { clock, passes } = passesAt();
        const pass = passes.issue();
        expect(passes.judge(pass)).toBe("good");
        clock.at = Date.UTC(2026, 10, 13, 11, 59, 59);
        expect(passes.judge(pass)).toBe("good");
        clock.at = Date.UTC(2026, 10, 13, 12, 0);
        expect(passes.judge(pass)).toBe("run-out");
    });

    it("is not genuine when its time or its signature is altered", () => {
        const { passes } = passesAt();
        const [time, signature] = passes.issue().split(".") as [string, string];
        expect(passes.judge(`${Number(time) + 3600}.${signature}`)).toBe("not-genuine");
        expect(passes.judge(`${Number(time) - 3600}.${signature}`)).toBe("not-genuine");
        const other = signature.startsWith("A")
            ? `B${signature.slice(1)}`
            : `A${signature.slice(1)}`;
        expect(passes.judge(`${time}.${other}`)).toBe("not-genuine");
        expect(passes.judge(`${time}.${signature.slice(0, -2)}`)).toBe("not-genuine");
    });

    it("is not genuine under another key", () => {
        const pass = passesAt().passes.issue();
        expect(passesAt(AT, Buffer.alloc(32, 8)).passes.judge(pass)).toBe("not-genuine");
    });

    // Only a clock put back, or a key that got out, makes one of these.
    it("is not genuine when it is dated later than the server gives", () => {
        const later = passesAt(AT + 3 * HOUR).passes.issue();
        expect(passesAt().passes.judge(later)).toBe("not-genuine");
    });

    it("is not genuine when it is not a pass at all", () => {
        const { passes } = passesAt();
        for (const text of [
            "",
            "abc",
            "1.2.3",
            ".",
            "12345.",
            ".abcdef",
            "x".repeat(500),
            `${"9".repeat(60)}.${"a".repeat(80)}`,
        ]) {
            expect(passes.judge(text), JSON.stringify(text)).toBe("not-genuine");
        }
        expect(passes.judge(null)).toBe("not-genuine");
        expect(passes.judge(undefined)).toBe("not-genuine");
    });

    // So that someone who looked at the demo last week is not asked to press
    // again, and a pass found in an old log is worth nothing.
    it("can be renewed for thirty days after it runs out, and no longer", () => {
        const { clock, passes } = passesAt();
        const pass = passes.issue();
        clock.at = AT + 29 * DAY;
        expect(passes.judge(pass)).toBe("run-out");
        clock.at = AT + 31 * DAY;
        expect(passes.judge(pass)).toBe("not-genuine");
    });
});

describe("the key the passes are signed with", () => {
    it("is read from DEMO_PASS_KEY", () => {
        const hex = "ab".repeat(32);
        expect(demoPassKey({ DEMO_PASS_KEY: hex }).toString("hex")).toBe(hex);
    });

    // Unset, every server process makes its own: passes stop at the next
    // deploy, and people press once more.
    it("is made when it is unset, too short or not hex", () => {
        for (const env of [
            {},
            { DEMO_PASS_KEY: "" },
            { DEMO_PASS_KEY: "abcd" },
            { DEMO_PASS_KEY: "z".repeat(64) },
        ]) {
            const first = demoPassKey(env);
            expect(first.length).toBe(32);
            expect(demoPassKey(env).equals(first)).toBe(false);
        }
    });
});
