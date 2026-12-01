// @vitest-environment node
import { readdirSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";
import { sourceText, sourceTextOf } from "./source-text.ts";

// The rule: new text is always translated.
// Interface text lives in the catalogs, so text written directly in a
// component is text one language gets and four do not.

const app = join(import.meta.dirname, "..");

// Files with text not yet moved into the catalogs, each with why. The list
// only shrinks: a file that no longer has any is a failure until it is
// taken off, so nothing creeps back in under an old entry.
const UNTRANSLATED: { file: string; why: string }[] = [
    { file: "components/admin-nav.tsx", why: "the operator's pages stay English" },
    { file: "lib/admin.server.ts", why: "the operator's pages stay English" },
    { file: "lib/admin-email.ts", why: "the operator's pages stay English" },
    { file: "lib/two-factor.ts", why: "the operator's pages read the two-factor label in English" },
    { file: "routes/admin-account-plan.tsx", why: "the operator's pages stay English" },
    { file: "routes/admin-accounts.tsx", why: "the operator's pages stay English" },
    { file: "routes/admin-domain-decline.tsx", why: "the operator's pages stay English" },
    { file: "routes/admin-domains.tsx", why: "the operator's pages stay English" },
    { file: "routes/admin-invitations.tsx", why: "the operator's pages stay English" },
    { file: "routes/admin-invite-codes-new.tsx", why: "the operator's pages stay English" },
    { file: "routes/admin-invite-codes.tsx", why: "the operator's pages stay English" },
    { file: "routes/admin-login.tsx", why: "the operator's pages stay English" },
    { file: "routes/admin-protected-domain-new.tsx", why: "the operator's pages stay English" },
    { file: "routes/admin-protected-domains.tsx", why: "the operator's pages stay English" },
    { file: "routes/admin.tsx", why: "the operator's pages stay English" },
    {
        file: "lib/report-csv.server.ts",
        why: "a CSV export stays English, notes and headers alike: scripts read it",
    },
    {
        file: "routes/devices.csv.ts",
        why: "a CSV export stays English, notes and headers alike: scripts read it",
    },
    {
        file: "routes/events.csv.ts",
        why: "a CSV export stays English, notes and headers alike: scripts read it",
    },
    {
        file: "routes/funnels.csv.ts",
        why: "a CSV export stays English, notes and headers alike: scripts read it",
    },
    {
        file: "routes/goals.csv.ts",
        why: "a CSV export stays English, notes and headers alike: scripts read it",
    },
    {
        file: "routes/journeys.csv.ts",
        why: "a CSV export stays English, notes and headers alike: scripts read it",
    },
    {
        file: "routes/pages.csv.ts",
        why: "a CSV export stays English, notes and headers alike: scripts read it",
    },
    {
        file: "routes/screens.csv.ts",
        why: "a CSV export stays English, notes and headers alike: scripts read it",
    },
    {
        file: "routes/sources.csv.ts",
        why: "a CSV export stays English, notes and headers alike: scripts read it",
    },
    { file: "routes/locations.csv.ts", why: "CSV column headers stay English" },
    { file: "routes/settings.events.csv.ts", why: "CSV column headers stay English" },
];

// Text that is not in any language: names, codes and units.
// "Acme Shop" is the made-up project the dashboard's stories and mocks show,
// a customer's name rather than words to translate. Frameworks and programming
// languages are named as they name themselves.
const NOT_LANGUAGE = new Set([
    "AnalyticsTrend",
    "Analytics Trend",
    "Deasil",
    "DB-IP",
    "EN",
    "px",
    "©",
    "·",
    "→",
    "—",
    "/",
    "Acme Shop",
    "WXT",
    "Plasmo",
    "CRXJS",
    "Swift",
    "Kotlin",
    "Rust",
    "JavaScript",
    "Python",
    "C#",
    "acme.com",
    "npm install",
    "manifest.json",
    "WordPress",
    "Google Tag Manager",
    "Webflow",
    "Ghost",
]);

function sources(): string[] {
    const files: string[] = [];
    for (const dir of ["routes", "components", "charts", "maps", "lib"]) {
        for (const entry of readdirSync(join(app, dir), { recursive: true, withFileTypes: true })) {
            if (!entry.isFile() || !/\.tsx?$/.test(entry.name)) continue;
            if (/\.(test|stories)\.tsx?$/.test(entry.name) || /fixtures/.test(entry.name)) continue;
            // A translated prose page is the translation itself.
            if (/\.(fr|es|pt|de)\.tsx$/.test(entry.name)) continue;
            files.push(relative(app, join(entry.parentPath, entry.name)).replaceAll("\\", "/"));
        }
    }
    return files.sort();
}

const hits = new Map(
    sources().map((file) => [
        file,
        sourceText(join(app, file)).filter(({ text }) => !NOT_LANGUAGE.has(text)),
    ]),
);

describe("interface text", () => {
    it("is never written directly in a component", () => {
        const allowed = new Set(UNTRANSLATED.map(({ file }) => file));
        const found = [...hits]
            .filter(([file, texts]) => texts.length > 0 && !allowed.has(file))
            .flatMap(([file, texts]) => texts.map(({ text, line }) => `${file}:${line} "${text}"`));
        expect(
            found,
            "Move these into a catalog under app/i18n/messages/, in all five languages.",
        ).toEqual([]);
    });

    it("is listed as untranslated only while there is some", () => {
        const done = UNTRANSLATED.filter(({ file }) => (hits.get(file) ?? []).length === 0).map(
            ({ file }) => file,
        );
        expect(done, "These have no text left in them: take them off UNTRANSLATED.").toEqual([]);
    });

    // Release 2 put the dashboard, the account pages and the demo in every
    // language: what stays English now stays for good, with its reason.
    it("is listed only for a reason that lasts, never for a release still to come", () => {
        expect(
            UNTRANSLATED.filter(({ why }) => /^release \d/.test(why)).map(({ file }) => file),
        ).toEqual([]);
    });
});

describe("sourceTextOf", () => {
    const texts = (code: string) => sourceTextOf("x.tsx", code).map(({ text }) => text);

    it("finds text between tags, and in the attributes people read", () => {
        expect(
            texts(
                `export const A = () => <p title="Hover me" className="lede">Hello there <b>{"you"}</b></p>;`,
            ),
        ).toEqual(["Hover me", "Hello there", "you"]);
        expect(
            texts(
                `const A = () => <input aria-label="Email" placeholder="you@example.com" type="email" />;`,
            ),
        ).toEqual(["Email", "you@example.com"]);
        expect(texts(`const A = () => <img alt="A chart" src="/x.png" />;`)).toEqual(["A chart"]);
    });

    it("finds a meta export's title, description and alt", () => {
        expect(
            texts(
                `export function meta() { return pageMeta({ title: "Pricing", description: "Free.", path: "/pricing", imageAlt: "Card" }); }`,
            ),
        ).toEqual(["Pricing", "Free.", "Card"]);
    });

    it("finds labels and headings kept in data", () => {
        expect(
            texts(
                `const NAV = [{ id: "a", label: "Live demo", href: "/demo" }, { heading: "Legal" }];`,
            ),
        ).toEqual(["Live demo", "Legal"]);
    });

    it("leaves out a catalog key kept in data", () => {
        expect(texts(`const NAV = [{ label: "liveDemo" }, { heading: "legal" }];`)).toEqual([]);
    });

    it("finds sentences kept in plain strings", () => {
        expect(texts(`const LIMITS = [["Events per batch", "100"]];`)).toEqual([
            "Events per batch",
        ]);
    });

    it("leaves out what is not language", () => {
        expect(
            texts(
                `const A = () => <div className="mk-nav page" id="x" data-x="Hello world">{" "}<code>npm install x</code></div>;`,
            ),
        ).toEqual([]);
        expect(
            texts(
                `import x from "Some Module";\nthrow new Error("Something went wrong here");\nconsole.log("Debug info here");`,
            ),
        ).toEqual([]);
    });

    it("finds words kept in template strings", () => {
        expect(texts("const a = `${n}% back in week ${w}`;\nconst b = `vs ${title}`;")).toEqual([
            "% back in week",
            "vs",
        ]);
        expect(
            texts("const A = () => <a aria-label={`Remove step ${n}`} className={`x ${y}`} />;"),
        ).toEqual(["Remove step"]);
    });

    it("finds text chosen inside an attribute a person reads", () => {
        expect(
            texts(
                `const A = () => <a aria-label={side ? "Add a step after" : "Add a step before"} title={t("removeStep")} />;`,
            ),
        ).toEqual(["Add a step after", "Add a step before"]);
    });

    it("finds text in elements passed through an attribute", () => {
        expect(
            texts(
                `const A = () => <Table className="report" cell={(row) => (row.x ? <span>not known</span> : row.y)} icon={<b>Hi there</b>} />;`,
            ),
        ).toEqual(["not known", "Hi there"]);
    });

    it("leaves out a style's or a log's template string", () => {
        expect(
            texts(
                "const s = { border: `1px solid ${colour}` };\ninput.log.error({ err }, `email not sent: ${subject}`);",
            ),
        ).toEqual([]);
        expect(texts("const s = { label: `Pages of ${list}` };")).toEqual(["Pages of"]);
    });

    it("leaves out a catalog key built in a template string", () => {
        expect(
            texts("const a = t(`${id}Title`);\nconst b = `script-src 'self' 'nonce-${nonce}'`;"),
        ).toEqual([]);
    });

    it("leaves out template strings that are code, markup or a developer's", () => {
        expect(
            texts(
                'const a = `chart-point ${x}`;\nconst b = `/projects/${id}?from=${day}`;\nconst c = `init({ writeKey: "${key}" })`;\nthrow new Error(`Goals responded ${status}`);',
            ),
        ).toEqual([]);
    });

    it("gives the line of each", () => {
        expect(
            sourceTextOf("x.tsx", `const A = () => (\n  <p>\n    Second line\n  </p>\n);`),
        ).toEqual([{ text: "Second line", line: 3 }]);
    });
});
