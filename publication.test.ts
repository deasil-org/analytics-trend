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
const BINARY = /\.(png|jpe?g|gif|webp|ico|woff2?|ttf|otf|mmdb|pdf|zip|gz)$/i;
// The lockfile is read for names (a dependency's address could carry one),
// not for keys or commit hashes, which it holds by the thousand as checksums.
const withLockfile = tracked.filter((file) => !BINARY.test(file));
const textFiles = withLockfile.filter((file) => file !== "pnpm-lock.yaml");

/** Every address in a text, each also as its plain form: decoded, unwrapped, without a +tag or a stray %xx before it. */
function addressesIn(written: string): string[] {
    const plain = written
        .toLowerCase()
        .replace(/%40|&#64;|&#x40;|\\u0040/g, "@")
        .replace(/\s*@\s*/g, "@");
    const found = new Set<string>();
    for (const address of plain.match(/[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/g) ?? []) {
        found.add(address);
        const [local = "", domain = ""] = address.replace(/^(%[0-9a-f]{2})+/, "").split("@");
        found.add(
            `${local.replace(/\+.*$/, "")}@${domain.replace(/^googlemail\.com$/, "gmail.com")}`,
        );
    }
    return [...found];
}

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

    // An address hides in many spellings; each is read back to one.
    it.each([
        "jane.doe@gmail.com",
        "JANE.DOE@GMAIL.COM",
        "mailto:jane.doe%40gmail.com",
        "href=%3Cjane.doe@gmail.com%3E",
        "jane.doe&#64;gmail.com",
        "jane.doe&#x40;gmail.com",
        "jane.doe\\u0040gmail.com",
        "jane.doe@\n    gmail.com",
        "jane.doe+news@gmail.com",
        "jane.doe@googlemail.com",
    ])("reads an address however it is written: %s", (written) => {
        expect(addressesIn(written)).toContain("jane.doe@gmail.com");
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
        const found = withLockfile.filter((file) => {
            const written = text(file);
            if (addressesIn(written).some((address) => PRIVATE.has(hashOf(address)))) return true;
            const lower = written.toLowerCase();
            // Words across line breaks too: a name can wrap.
            const words = lower.match(/[a-z0-9]+/g) ?? [];
            return words.some((word, i) => {
                if (PRIVATE.has(hashOf(word))) return true;
                if (!STARTS.has(hashOf(word))) return false;
                return [2, 3].some((n) => PRIVATE.has(sha256(words.slice(i, i + n).join(" "))));
            });
        });
        expect(found).toEqual([]);
        // Every tracked file is read; the first, cold read can take a while.
    }, 60_000);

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

// Contributors sign a licence grant, not a copyright assignment, by a comment
// the CLA workflow reads; and the name and logo stay with own-use copies only.
describe("contributing", () => {
    it("asks every contributor to sign the CLA", () => {
        expect(text("CONTRIBUTING.md")).toContain("(CLA.md)");
        const workflow = text(".github/workflows/cla.yml");
        expect(workflow).toMatch(/^\s*pull_request_target:/m);
        expect(workflow).toMatch(/^\s*issue_comment:/m);
        // A reopened pull request is checked again, like a new one.
        expect(workflow).toMatch(/types: \[opened, reopened, closed, synchronize\]/);
        expect(workflow).toMatch(/uses: contributor-assistant\/github-action@[0-9a-f]{40}\b/);
        expect(workflow).toContain(
            "path-to-document: https://github.com/deasil-org/analytics-trend/blob/master/CLA.md",
        );
        // pull_request_target runs with the repository's token: it must never
        // check out or run the pull request's code.
        expect(workflow).not.toMatch(/actions\/checkout|run:/);
    });

    it("grants Deasil a licence, not the copyright", () => {
        const cla = text("CLA.md");
        expect(cla).toContain("Deasil");
        expect(cla).toContain("licence");
        expect(cla).toContain("You keep the copyright");
        expect(cla.toLowerCase()).not.toMatch(/\bassign/);
    });

    it("keeps the name for own use, not for others' services", () => {
        const policy = text("TRADEMARKS.md");
        for (const heading of [
            "## Running your own copy",
            "## Offering it to others",
            "## Saying where it comes from",
        ])
            expect(policy).toContain(heading);
        expect(policy).toContain("based on AnalyticsTrend");
        // A fork made to send changes back is a contributor's, not a rival product.
        expect(policy).toContain("A fork made to contribute changes back");
    });
});

// Most readers arrive from a search or an AI assistant, as strangers: the
// README says what this is, how to run it, how to change it and under what
// terms, in that order, and points to each document that says more.
describe("the README", () => {
    it("introduces the project to a stranger", () => {
        const readme = text("README.md");
        const order = [
            "## Self-hosting",
            "## Development",
            "## Contributing",
            "## Security",
            "## Licence",
        ].map((heading) => readme.split("\n").indexOf(heading));
        expect(order.every((at) => at > 0)).toBe(true);
        expect([...order].sort((a, b) => a - b)).toEqual(order);
        for (const link of [
            "https://analyticstrend.com/docs/guide/self-hosting",
            "(CONTRIBUTING.md)",
            "(SECURITY.md)",
            "(TRADEMARKS.md)",
        ])
            expect(readme).toContain(link);
    });

    it("says nothing about one particular server", () => {
        expect(text("README.md")).not.toMatch(/droplet|analyticstrend\.com\/signup/i);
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

describe("the plug-in lists", () => {
    // The public repository runs no plug-ins: a build that adds its own
    // replaces these files (CONTRIBUTING.md, "Plug-in points"). An entry committed
    // here would ship to every self-hosted copy.
    it.each([
        "apps/api/src/plugins.ts",
        "apps/web/app/plugins.ts",
        "apps/web/app/plugin-routes.ts",
    ])("%s ships empty", (file) => {
        expect(text(file)).toMatch(/export const \w+: [\w<>{}:;,\s]+\[\] = \[\];/);
    });
});

describe("billing", () => {
    // The public repository bills nobody: plans, trials, usage limits and
    // payments are analyticstrend.com's own build's, added through the plug-in
    // points. A self-hosted copy never had any.
    const tracked = execFileSync("git", ["ls-files"], { cwd: ROOT, encoding: "utf8" })
        .split("\n")
        .filter(Boolean);

    it("has no billing or plans code", () => {
        expect(tracked.filter((file) => /^apps\/api\/src\/(billing|plans)\//.test(file))).toEqual(
            [],
        );
        expect(
            tracked.filter(
                (file) =>
                    /^apps\/web\/app\/routes\/[^/]*(billing|plan)[^/]*$/.test(file) &&
                    !/\.test\.tsx?$/.test(file),
            ),
        ).toEqual([]);
    });

    // Setting Stripe's keys, or a billing provider, on a self-hosted copy
    // does nothing: no source in this repository reads them.
    it("reads no payment setting", () => {
        const readers = tracked.filter(
            (file) =>
                /^apps\/(api\/src|web\/app)\/.*\.tsx?$/.test(file) &&
                !/\.test\.tsx?$/.test(file) &&
                /process\.env(\.|\[["'])(STRIPE_|BILLING_)/.test(text(file)),
        );
        expect(readers).toEqual([]);
    });

    it("depends on no payment provider", () => {
        for (const file of tracked.filter((name) => name.endsWith("package.json"))) {
            const pkg = JSON.parse(text(file)) as Record<
                string,
                Record<string, string> | undefined
            >;
            const deps = Object.keys({
                ...pkg.dependencies,
                ...pkg.devDependencies,
                ...pkg.peerDependencies,
            });
            expect(
                deps.filter((dep) =>
                    /^stripe$|^@stripe\/|^@deasil-modules\/|^analytics-trend-hosted$/.test(dep),
                ),
                file,
            ).toEqual([]);
        }
    });
});
