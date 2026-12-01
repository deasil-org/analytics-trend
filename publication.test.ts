import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

// This repository is published as open source (AGPL-3.0). Everything git
// tracks is public, so these hold the tree to what a public repository may
// say: no internal notes, no private address, no key but a test's own, and
// no pointer into a history nobody outside can see.

const ROOT = import.meta.dirname;
const tracked = execFileSync("git", ["ls-files", "-z"], { cwd: ROOT, encoding: "utf8" })
    .split("\0")
    .filter(Boolean);
const sha256 = (value: string) => createHash("sha256").update(value).digest("hex");
const PRIVATE = new Set([
    "461c0f794bdf6745be44dab36f93a70bca33a0fb3648481cd5b89023e7ce2d03",
    "c36f1c88370adcd9af2a3004be502fe00e6ba2763ff4c123f06988f63b07e21d",
    "33e4fd9788791399095b15e529e8f34487d41026187cc4c024c706d9ad2dd6d0",
    "be74e91681e328fed5b2bd3a64348177be823d6ff01edb9d134012d0a001856a",
    "444f4d015441dc069e974f20c4d5b77c842cda7eacc8edf8db77a455f6a57f7c",
]);
// The first word of each private phrase, so only those start a phrase check.
const STARTS = new Set([
    "4ea140588150773ce3aace786aeef7f4049ce100fa649c94fbbddb960f1da942",
    "b96d1612749c4feb5d11e300e04846e3c13f6d98bc9992d80a97615bd8518537",
]);
const text = (file: string) => readFileSync(join(ROOT, file), "utf8");
const textFiles = tracked.filter(
    (file) =>
        !/\.(png|jpe?g|gif|webp|ico|woff2?|ttf|otf|mmdb|pdf|zip|gz)$/i.test(file) &&
        file !== "pnpm-lock.yaml",
);

describe("what the repository tracks", () => {
    it("tracks no internal note", () => {
        const notes = tracked.filter(
            (file) =>
                (file.startsWith("documentation/") &&
                    ![
                        "documentation/privacy-promises.md",
                        "documentation/translation-glossary.md",
                    ].includes(file)) ||
                /^(CLAUDE\.md|AGENTS\.md|\.claude\/|\.superpowers\/)/.test(file),
        );
        expect(notes).toEqual([]);
    });

    // By their SHA-256, so this file does not publish what it keeps out:
    // a private address, two old names, and a company name that is not ours.
    it("names no private address or old name", () => {
        const hashes = new Map<string, string>();
        const hashOf = (value: string) => {
            let hash = hashes.get(value);
            if (hash === undefined) hashes.set(value, (hash = sha256(value)));
            return hash;
        };
        const found = textFiles.filter((file) => {
            const lower = text(file).toLowerCase();
            const addresses = lower.match(/[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/g) ?? [];
            if (addresses.some((address) => PRIVATE.has(hashOf(address)))) return true;
            // Words across line breaks too: a name can wrap.
            const words = lower.match(/[a-z0-9]+/g) ?? [];
            return words.some((word, i) => {
                if (PRIVATE.has(hashOf(word))) return true;
                if (!STARTS.has(hashOf(word))) return false;
                return [2, 3].some((n) => PRIVATE.has(sha256(words.slice(i, i + n).join(" "))));
            });
        });
        expect(found).toEqual([]);
    });

    it("holds no private key but the test fixtures", () => {
        const found = textFiles.filter((file) => /BEGIN [A-Z ]*PRIVATE KEY/.test(text(file)));
        expect(found).toEqual(["apps/api/src/oauth/fetch-document.test.ts"]);
    });

    it("names no commit of the old history", () => {
        const found = textFiles.filter(
            (file) =>
                file !== "publication.test.ts" &&
                /\b(master|main|commit) (at |is )?[0-9a-f]{7,40}\b|\bsince [0-9a-f]{7}\b/.test(
                    text(file),
                ),
        );
        expect(found).toEqual([]);
    });
});

describe("the licence", () => {
    it("is the GNU AGPL, version 3, as published", () => {
        const licence = text("LICENSE");
        expect(licence).toMatch(
            /^\s*GNU AFFERO GENERAL PUBLIC LICENSE\s+Version 3, 19 November 2007/,
        );
        expect(licence.split("\n")).toHaveLength(662);
    });

    it("is named the same way by every package", () => {
        for (const file of tracked.filter((file) => file.endsWith("package.json"))) {
            expect((JSON.parse(text(file)) as { license?: string }).license, file).toBe(
                "AGPL-3.0-only",
            );
        }
    });
});
