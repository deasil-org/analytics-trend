import { readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import { pathToFileURL } from "node:url";
import { beforeAll, describe, expect, it } from "vitest";

// What a person reads from the API comes from the catalogs in
// src/i18n/messages, in their language: the
// errors the site shows and every email. Text written as English in the code
// is text the French, Spanish, Portuguese and German readers get in English.
// Developers' errors (collector, MCP) and the operator's pages stay English.

const src = join(import.meta.dirname, "..");
const EXCLUDED =
    /^(collect|mcp|admin|i18n)\/|\.test\.tsx?$|^mail\/emails\/(preview\/|render-test\.ts)/;

const files = (dir: string): string[] =>
    readdirSync(dir, { withFileTypes: true }).flatMap((entry) =>
        entry.isDirectory()
            ? files(join(dir, entry.name))
            : /\.tsx?$/.test(entry.name)
              ? [join(dir, entry.name)]
              : [],
    );
const sources = files(src)
    .map((file) => relative(src, file).replaceAll("\\", "/"))
    .filter((file) => !EXCLUDED.test(file));

// The emails' words, found by the web's own scanner (its oxc-based reader of
// JSX text, people-read attributes and sentences in strings). Loaded by a
// computed path so the API's build, rooted at src/, never compiles the web.
const MAIL =
    /^(mail\/emails\/[^/]+\.tsx|mail\/messages\.ts|mail\/domain-request-mail\.ts|accounts\/invitation-mail\.ts|billing\/mail\.ts|notifications\/[^/]+\.ts|plans\/usage-mail\.ts)$/;

/** Files with text still to move into a catalog. Only ever shrinks. */
const UNTRANSLATED: { file: string; why: string }[] = [
    {
        file: "billing/open.ts",
        why: "to the operator, on the command line and the admin page, who reads English",
    },
    { file: "mail/domain-request-mail.ts", why: "to the operator, who reads English" },
    { file: "mail/emails/domain-request.tsx", why: "to the operator, who reads English" },
];

type Found = { text: string; line: number };
let hits: Map<string, Found[]>;

// What the scanner finds in an email that no language translates: the brand,
// its address and the frame's colours.
const NOT_LANGUAGE = (text: string) =>
    text === "AnalyticsTrend" || text === "analyticstrend.com" || /^#[0-9a-f]{6}$/i.test(text);

// OAuth's error codes (RFC 6749 §4.1.2.1, §5.2) are words for the client's
// software to match, the same in every language, so an `error:` that is one
// of these, quoted, is no one's text. Only codes the API sends are listed.
const OAUTH_CODES = [
    "access_denied",
    "invalid_request",
    "invalid_grant",
    "invalid_client",
    "invalid_scope",
    "unsupported_grant_type",
    "unsupported_response_type",
];
const OAUTH_CODE = new RegExp(`error:\\s*["'](?:${OAUTH_CODES.join("|")})["']`);
const isText = (line: string) =>
    /error:\s*(["'`](?![a-z][A-Za-z]*["'])|[A-Z_]{3,}\b)/.test(line.replace(OAUTH_CODE, ""));

beforeAll(async () => {
    const scanner = pathToFileURL(
        join(src, "..", "..", "web", "app", "i18n", "source-text.ts"),
    ).href;
    const { sourceTextOf } = (await import(/* @vite-ignore */ scanner)) as {
        sourceTextOf: (file: string, code: string) => Found[];
    };
    hits = new Map(
        sources.map((file) => {
            const code = readFileSync(join(src, file), "utf8");
            const errors = code
                .split("\n")
                .map((line, index) => ({ text: line.trim(), line: index + 1 }))
                // A quoted camelCase word is a message's key, not its text.
                .filter(({ text }) => isText(text));
            return [
                file,
                [
                    ...errors,
                    ...(MAIL.test(file)
                        ? sourceTextOf(file, code).filter(({ text }) => !NOT_LANGUAGE(text))
                        : []),
                ],
            ];
        }),
    );
});

describe("the API's text a person reads", () => {
    it("is in the catalogs, not the code", () => {
        const allowed = new Set(UNTRANSLATED.map(({ file }) => file));
        const found = [...hits]
            .filter(([file, texts]) => texts.length > 0 && !allowed.has(file))
            .flatMap(([file, texts]) => texts.map(({ text, line }) => `${file}:${line} ${text}`));
        expect(found, "Move these into src/i18n/messages, in all five languages.").toEqual([]);
    });

    it("lets an OAuth error code through, and only that", () => {
        expect(isText(`{ error: "access_denied", state }`)).toBe(false);
        expect(isText(`{ error: "access_denied_for_now" }`)).toBe(true);
        expect(isText(`{ error: "Access was denied." }`)).toBe(true);
        expect(isText(`{ error: "tokenKind" }`)).toBe(false);
    });

    it("is listed as untranslated only while there is some", () => {
        const done = UNTRANSLATED.filter(({ file }) => (hits.get(file) ?? []).length === 0).map(
            ({ file }) => file,
        );
        expect(done, "These have no text left in them: take them off UNTRANSLATED.").toEqual([]);
    });

    // Release 2 put every error and email in every language: what stays
    // English now is the operator's, for good.
    it("is listed only for a reason that lasts, never for a release still to come", () => {
        expect(
            UNTRANSLATED.filter(({ why }) => /^release \d/.test(why)).map(({ file }) => file),
        ).toEqual([]);
    });
});
