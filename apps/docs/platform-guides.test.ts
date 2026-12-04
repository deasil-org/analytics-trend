import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import type { DocsLocale } from "./.vitepress/i18n/index.ts";
import { guideSidebar } from "./.vitepress/locales.ts";
import webflowDe from "../web/app/i18n/messages/de/projects.ts";
import webflowEn from "../web/app/i18n/messages/en/projects.ts";
import webflowEs from "../web/app/i18n/messages/es/projects.ts";
import webflowFr from "../web/app/i18n/messages/fr/projects.ts";
import webflowPt from "../web/app/i18n/messages/pt/projects.ts";
import { hasHeading, LOCALES, localePrefix, readPage, says, section } from "./docs-pages.ts";

const PAGE = { en: webflowEn, fr: webflowFr, es: webflowEs, pt: webflowPt, de: webflowDe };

// The four platform guides: each
// covers installing, leaving yourself out, an event, checking it works,
// updating and removing, in every language, with the tag of the release the
// docs are built against.

const GUIDES = ["wordpress", "gtm", "webflow", "ghost"] as const;
const SECTIONS = [
    "install",
    "leave-yourself-out",
    "send-an-event",
    "check-it-works",
    "update",
    "remove",
];

const DIR = import.meta.dirname;
const SDK = path.join(DIR, "node_modules", "@analyticstrend", "web");
const { version } = JSON.parse(readFileSync(path.join(SDK, "package.json"), "utf8")) as {
    version: string;
};
const hash = createHash("sha384")
    .update(readFileSync(path.join(SDK, "dist", "script.js")))
    .digest("base64");

const WORDING: Record<DocsLocale, { paidPlan: string; compliance: RegExp }> = {
    en: {
        paidPlan: "paid site plan or a paid workspace plan",
        compliance: /GDPR[- ]compliant|compliant with|compliance/i,
    },
    fr: {
        paidPlan: "forfait de site payant ou un forfait d’espace de travail payant",
        compliance: /conforme (au|à)|conformité/i,
    },
    es: {
        paidPlan: "plan de sitio de pago o un plan de espacio de trabajo de pago",
        compliance: /cumple (con )?el RGPD|conforme (al|con)|cumplimiento/i,
    },
    pt: {
        paidPlan: "plano de site pago ou um plano de workspace pago",
        compliance:
            /em conformidade|conforme (a|à|com) (LGPD|GDPR|RGPD)|compatível com a (LGPD|GDPR)/i,
    },
    de: {
        paidPlan: "kostenpflichtigen Website-Tarif oder einem kostenpflichtigen Workspace-Tarif",
        compliance: /DSGVO-konform|konform mit|Konformität/i,
    },
};

describe.each(LOCALES)("the platform guides in %s", (locale) => {
    const p = localePrefix(locale);
    const read = (guide: (typeof GUIDES)[number]) => readPage(locale, `guide/install-${guide}.md`);

    it("each platform guide exists, with install, an event, checking, updating and removing", () => {
        for (const guide of GUIDES) {
            for (const id of SECTIONS)
                expect(hasHeading(read(guide), id), `${guide} #${id}`).toBe(true);
        }
    });

    it("the Webflow guide says a paid plan is needed before its first step", () => {
        const text = read("webflow");
        const plan = text.search(says(WORDING[locale].paidPlan));
        expect(plan).toBeGreaterThan(-1);
        expect(plan).toBeLessThan(text.indexOf("\n## "));
    });

    it("every guide's tag is the current release's", () => {
        for (const guide of GUIDES) {
            const text = read(guide);
            for (const [, used] of text.matchAll(/@analyticstrend\/web@([0-9.]+)/g))
                expect(used, guide).toBe(version);
            for (const [, used] of text.matchAll(/integrity="(sha384-[^"]+)"/g))
                expect(used, guide).toBe(`sha384-${hash}`);
        }
        for (const guide of ["ghost"] as const) {
            expect(read(guide), guide).toContain(
                `https://cdn.jsdelivr.net/npm/@analyticstrend/web@${version}/dist/script.js`,
            );
            expect(read(guide), guide).toContain(`integrity="sha384-${hash}"`);
        }
    });

    it("the WordPress and GTM guides give the store route and the by-hand route", () => {
        const wordpress = section(read("wordpress"), "install");
        expect(wordpress).toContain("WordPress.org");
        expect(wordpress).toContain(
            "https://github.com/deasil-org/analytics-trend-integrations/releases/latest",
        );
        const gtm = section(read("gtm"), "install");
        expect(gtm).toContain("Community Template Gallery");
        expect(gtm).toContain("https://github.com/deasil-org/analytics-trend-gtm");
    });

    // Webflow's review: the app delivers every script, so its guide has
    // nothing pasted into a site, not even an event.
    it("the Webflow guide gives only the app, with Change and Remove, and no code", () => {
        const text = read("webflow");
        expect(text).toContain("Marketplace");
        expect(text).not.toContain("data-write-key=");
        expect(text).not.toMatch(/<script|```/);
        // The Webflow page's own buttons, as that language's page shows them.
        const page = PAGE[locale];
        expect(section(text, "install")).toContain(`**${page.webflowAdd}**`);
        expect(section(text, "update")).toContain(`**${page.webflowChange}**`);
        expect(section(text, "remove")).toContain(`**${page.webflowRemove}**`);
    });

    it("the Ghost guide shows a member sign-up as an event", () => {
        // Ghost sends a new member back with ?action=signup&success=true once
        // their sign-up link is followed, from Portal and from a theme's form.
        const event = section(read("ghost"), "send-an-event");
        expect(event).toContain('get("action") === "signup"');
        expect(event).toContain('get("success") === "true"');
        expect(event).toContain('window.analyticsTrend?.track("member_signup")');
        expect(event).toContain(`${p}/guide/goals`);
    });

    it("the GTM guide shows GTM's own consent settings", () => {
        expect(read("gtm")).toMatch(/Consent\s+Settings/);
    });

    it("no guide claims compliance", () => {
        for (const guide of GUIDES)
            expect(read(guide), guide).not.toMatch(WORDING[locale].compliance);
    });

    it("the sidebar lists the four guides in every language", () => {
        const linked = guideSidebar(locale).flatMap((group) =>
            group.items!.map((item) => item.link!),
        );
        for (const guide of GUIDES) expect(linked).toContain(`${p}/guide/install-${guide}`);
    });

    it("the website guide's Without a build step links the four", () => {
        const without = section(readPage(locale, "guide/install-web.md"), "without-a-build-step");
        for (const guide of GUIDES) expect(without).toContain(`${p}/guide/install-${guide}`);
    });

    it("the SDK reference documents the page global and the early queue", () => {
        const reference = readPage(locale, "reference/web-sdk.md");
        expect(section(reference, "options-from-a-page-global")).toContain(
            "window.analyticsTrendConfig",
        );
        expect(section(reference, "events-sent-before-the-script-loads")).toContain(
            "window.analyticsTrendQueue",
        );
    });

    // An install through the page global, as Tag Manager's is, needs each key's
    // spelling: the attribute's, in camel case, without data-.
    it("the script tag's table gives each attribute's key in the page global", () => {
        const rows = section(readPage(locale, "reference/web-sdk.md"), "the-script-tag")
            .split("\n")
            .filter((line) => line.startsWith("| `data-"));
        expect(rows.length).toBeGreaterThan(10);
        for (const row of rows) {
            const attribute = /^\| `data-([a-z-]+)/.exec(row)![1]!;
            const key = attribute.replace(/-([a-z])/g, (_, letter: string) => letter.toUpperCase());
            expect(row, attribute).toMatch(
                new RegExp(`^\\| \`data-${attribute}[^|]*\\| \`${key}\` \\|`),
            );
        }
    });
});
