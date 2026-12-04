import { describe, expect, it } from "vitest";
import { startupProblems } from "./startup-checks.ts";

const SELF_HOSTED = {
    APP_URL: "https://analytics.example.org",
    MAIL_FROM: "Analytics <no-reply@example.org>",
    ORGANISATION_NAME: "Example Org",
    ACCEPT_TERMS: "yes",
};

describe("startupProblems", () => {
    it("refuses analyticstrend.com without EDITION=hosted", () => {
        for (const url of ["https://analyticstrend.com", "https://staging.analyticstrend.com/"]) {
            const problems = startupProblems({ ...SELF_HOSTED, APP_URL: url });
            expect(problems).toHaveLength(1);
            expect(problems[0]).toContain("EDITION=hosted");
        }
    });

    it("lets the hosted edition start, with or without APP_URL", () => {
        expect(
            startupProblems({ EDITION: "hosted", APP_URL: "https://analyticstrend.com" }),
        ).toEqual([]);
        expect(startupProblems({ EDITION: "hosted" })).toEqual([]);
    });

    it("names every setting a self-hosted copy is missing", () => {
        const problems = startupProblems({});
        expect(problems).toHaveLength(4);
        for (const name of ["APP_URL", "MAIL_FROM", "ORGANISATION_NAME", "ACCEPT_TERMS=yes"]) {
            expect(problems.filter((problem) => problem.includes(name))).toHaveLength(1);
        }
        expect(problems.find((problem) => problem.includes("ACCEPT_TERMS"))).toContain(
            "https://analyticstrend.com/self-hosting-terms",
        );
    });

    it("lets a self-hosted copy with its settings start", () => {
        expect(startupProblems(SELF_HOSTED)).toEqual([]);
        expect(startupProblems({ ...SELF_HOSTED, ACCEPT_TERMS: " YES " })).toEqual([]);
    });

    it("refuses a self-hosted copy that sends mail as analyticstrend.com", () => {
        const problems = startupProblems({
            ...SELF_HOSTED,
            MAIL_FROM: "AnalyticsTrend <no-reply@analyticstrend.com>",
        });
        expect(problems).toHaveLength(1);
        expect(problems[0]).toContain("MAIL_FROM");
    });

    it("refuses an APP_URL that is not an http(s) address", () => {
        for (const url of ["analytics.example.org", "ftp://analytics.example.org", "not a url"]) {
            const problems = startupProblems({ ...SELF_HOSTED, APP_URL: url });
            expect(problems).toHaveLength(1);
            expect(problems[0]).toContain("APP_URL");
        }
    });

    it("refuses terms or privacy addresses that are not web addresses", () => {
        for (const [name, value] of [
            ["TERMS_URL", "javascript:alert(1)"],
            ["PRIVACY_URL", "example.org/privacy"],
        ]) {
            const problems = startupProblems({ ...SELF_HOSTED, [name]: value });
            expect(problems, name).toHaveLength(1);
            expect(problems[0]).toContain(name);
        }
        expect(
            startupProblems({
                ...SELF_HOSTED,
                TERMS_URL: "https://example.org/terms",
                PRIVACY_URL: "https://example.org/privacy",
            }),
        ).toEqual([]);
    });
});

// The example keys in .env.example are public: a session sealed with one can
// be forged by anyone, as any login, the operator included. In production
// both editions refuse them, and any key that is one character repeated.
describe("startupProblems and the example keys", () => {
    const REAL = {
        NODE_ENV: "production",
        SESSION_SECRET: "3f9a1c0e7b2d4a6f8e1c3b5d7f9a0c2e4b6d8f1a3c5e7b9d0f2a4c6e8b1d3f5a",
        TWO_FACTOR_KEY: "a7c1e3b5d9f0a2c4e6b8d1f3a5c7e9b0d2f4a6c8e1b3d5f7a9c0e2b4d6f8a1c3",
    };

    it.each([
        ["SESSION_SECRET", "0".repeat(64)],
        ["TWO_FACTOR_KEY", "1".repeat(64)],
        ["SESSION_SECRET", "a".repeat(64)],
    ])("refuses %s = %s in production, in both editions", (name, value) => {
        for (const edition of [SELF_HOSTED, { EDITION: "hosted" }]) {
            const problems = startupProblems({ ...edition, ...REAL, [name]: value });
            expect(problems).toHaveLength(1);
            expect(problems[0]).toContain(name);
            expect(problems[0]).toContain("openssl rand -hex 32");
        }
    });

    it("lets real keys start, and leaves development alone", () => {
        expect(startupProblems({ ...SELF_HOSTED, ...REAL })).toEqual([]);
        expect(startupProblems({ EDITION: "hosted", ...REAL })).toEqual([]);
        expect(
            startupProblems({
                ...SELF_HOSTED,
                SESSION_SECRET: "0".repeat(64),
                TWO_FACTOR_KEY: "1".repeat(64),
            }),
        ).toEqual([]);
    });
});
