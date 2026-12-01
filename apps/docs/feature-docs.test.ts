import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import type { DocsLocale } from "./.vitepress/i18n/index.ts";
import { guideSidebar } from "./.vitepress/locales.ts";
import {
    hasHeading,
    LOCALES,
    localePrefix,
    pagesOf,
    readPage,
    says,
    section,
} from "./docs-pages.ts";

// Every feature card on the docs home links to the page that explains it, and
// the guides for goals, funnels and events carry worked examples. The build
// catches a dead page but not a dead #heading, so these check both, in every
// language.
const DIR = import.meta.dirname;
const read = (file: string) => readFileSync(path.join(DIR, file), "utf8");

// VitePress's own slugify (vitepress/dist/node, from @mdit-vue/shared), so an
// anchor is checked against the id the build will actually give a heading.
// Its control-character regex is a filter here, which the linter allows.
const rSpecial = /[\s~`!@#$%^&*()\-_+=[\]{}|\\;:"'“”‘’<>,.?/]+/g;
const rCombining = /[̀-ͯ]/g;
const withoutControls = (text: string) =>
    [...text].filter((char) => char.charCodeAt(0) > 0x1f).join("");
const slugify = (text: string) =>
    withoutControls(text.normalize("NFKD").replace(rCombining, ""))
        .replace(rSpecial, "-")
        .replace(/-{2,}/g, "-")
        .replace(/^-+|-+$/g, "")
        .replace(/^(\d)/, "_$1")
        .toLowerCase();

function anchorsOf(text: string): string[] {
    const outsideCode = text.replace(/^```[\s\S]*?^```/gm, "");
    return [...outsideCode.matchAll(/^#{1,6}\s+(.+)$/gm)].map(([, heading]) => {
        const explicit = /\{#([^}]+)\}\s*$/.exec(heading!);
        if (explicit) return explicit[1]!;
        return slugify(heading!.replace(/`/g, "").replace(/\[([^\]]*)\]\([^)]*\)/g, "$1"));
    });
}

// "" when the link resolves, otherwise why not. A translated page's link
// carries its language: /fr/guide/goals is fr/guide/goals.md.
function problemWith(link: string): string {
    const [page = "", hash] = link.replace(/^\//, "").split("#");
    const file = page === "" || page.endsWith("/") ? `${page}index.md` : `${page}.md`;
    if (!existsSync(path.join(DIR, file))) return `${link}: no page ${file}`;
    if (hash && !anchorsOf(read(file)).includes(hash))
        return `${link}: no heading #${hash} in ${file}`;
    return "";
}

const internalLinks = (text: string) =>
    [
        ...text.matchAll(/\]\((\/(?:(?:fr|es|pt|de)\/)?(?:guide|reference|articles)\/[^)\s]*)\)/g),
    ].map(([, link]) => link!.replace(/\.md(?=#|$)/, ""));

// Dashboard labels are the dashboard's own, in each language; other wording is
// the page's.
const WORDING: Record<
    DocsLocale,
    {
        never: RegExp;
        firstScreens: string;
        screensOnly: string;
        onceADay: string;
        notLinked: RegExp;
        notTracking: RegExp;
        notShared: RegExp;
        upTo20: string;
        windows: string[];
        fewerThan5: string;
        thirtyMinutes: string;
    }
> = {
    en: {
        never: /never/i,
        firstScreens: "First screens",
        screensOnly: "Screens only",
        onceADay: "once a day",
        notLinked: /not linked to/i,
        notTracking: /not used for tracking/i,
        notShared: /not shared/i,
        upTo20: "up to 20",
        windows: ["1 hour", "1 day", "7 days"],
        fewerThan5: "fewer than 5",
        thirtyMinutes: "30 minutes",
    },
    fr: {
        never: /jamais/i,
        firstScreens: "Premiers écrans",
        screensOnly: "Écrans uniquement",
        onceADay: "une fois par jour",
        notLinked: /non lié à/i,
        notTracking: /non utilisé pour le pistage/i,
        notShared: /non partagé/i,
        upTo20: "jusqu’à 20",
        windows: ["1 heure", "1 jour", "7 jours"],
        fewerThan5: "moins de 5",
        thirtyMinutes: "30 minutes",
    },
    es: {
        never: /nunca/i,
        firstScreens: "Primeras pantallas",
        screensOnly: "Solo pantallas",
        onceADay: "una vez al día",
        notLinked: /no vinculado a/i,
        notTracking: /no usado para rastreo/i,
        notShared: /no se comparte/i,
        upTo20: "hasta 20",
        windows: ["1 hora", "1 día", "7 días"],
        fewerThan5: "menos de 5",
        thirtyMinutes: "30 minutos",
    },
    pt: {
        never: /nunca/i,
        firstScreens: "Primeiras telas",
        screensOnly: "Só telas",
        onceADay: "uma vez por dia",
        notLinked: /não vinculado à/i,
        notTracking: /não usado para rastreamento/i,
        notShared: /não compartilhado/i,
        upTo20: "até 20",
        windows: ["1 hora", "1 dia", "7 dias"],
        fewerThan5: "menos de 5",
        thirtyMinutes: "30 minutos",
    },
    de: {
        never: /\bnie\b/i,
        firstScreens: "Erste Bildschirme",
        screensOnly: "Nur Bildschirme",
        onceADay: "einmal pro Tag",
        notLinked: /nicht mit der Identität[^.]*verknüpft/i,
        notTracking: /nicht für Tracking verwendet/i,
        notShared: /nicht weitergegeben/i,
        upTo20: "bis zu 20",
        windows: ["1 Stunde", "1 Tag", "7 Tagen"],
        fewerThan5: "weniger als 5",
        thirtyMinutes: "30 Minuten",
    },
};

describe.each(LOCALES)("in %s", (locale) => {
    const p = localePrefix(locale);
    const page = (file: string) => readPage(locale, file);
    const words = WORDING[locale];

    describe("the docs home", () => {
        const index = page("index.md");
        const frontmatter = /^---\n([\s\S]*?)\n---/.exec(index.replace(/\r\n/g, "\n"))![1]!;
        const features = frontmatter.slice(frontmatter.indexOf("\nfeatures:"));

        it("offers the script tag from the hero", () => {
            expect(frontmatter).toContain(`link: ${p}/guide/install-web#without-a-build-step`);
        });

        it("links every feature card to its docs", () => {
            const cards = features.match(/^ {2}- title:/gm) ?? [];
            const links = features.match(/^ {4}link: /gm) ?? [];
            expect(cards.length).toBeGreaterThanOrEqual(8);
            expect(links.length).toBe(cards.length);
        });

        it("fills its rows: a multiple of three cards, as VitePress lays them out", () => {
            expect((features.match(/^ {2}- title:/gm) ?? []).length % 3).toBe(0);
        });

        it("names goals, funnels, journeys, events and exports among its cards", () => {
            for (const link of [
                "/guide/goals",
                "/guide/funnels",
                "/guide/journeys",
                "/guide/events",
                "/guide/reports#exporting",
            ]) {
                expect(features).toContain(`link: ${p}${link}`);
            }
        });

        it("has no link to a page or heading that does not exist", () => {
            const links = [...frontmatter.matchAll(/link: (\/\S+)/g)].map(([, link]) => link!);
            expect(links.map(problemWith).filter(Boolean)).toEqual([]);
        });
    });

    describe("the sidebar", () => {
        // A page outside the sidebar is still built and still in the sitemap, but
        // nobody reading the docs can find their way to it.
        it("lists every guide and reference page", () => {
            const linked = guideSidebar(locale).flatMap((group) =>
                group.items!.map((item) => item.link!),
            );
            const pages = [...pagesOf(locale, "guide"), ...pagesOf(locale, "reference")].map(
                (file) => `${p}/${file.replace(/\.md$/, "")}`,
            );
            expect(pages.filter((each) => !linked.includes(each))).toEqual([]);
        });
    });

    // How an app sends its screens, and where they show.
    describe("screens in the docs", () => {
        it("are in the App guide: when to send one, the batch, and what never to put in a name", () => {
            const screens = section(page("guide/install-app.md"), "screens");
            expect(screens).toContain("screen_view");
            expect(screens).toContain("$screen");
            expect(screens).toMatch(words.never);
            expect(screens).toMatch(says(words.firstScreens));
        });

        it("are a reserved property on the collector API page", () => {
            expect(page("reference/collector-api.md")).toContain("$screen");
        });

        it("have a goal kind in the goals guide, and Screens only in the journeys guide", () => {
            expect(section(page("guide/goals.md"), "a-screen-reached")).toContain("screen_view");
            expect(page("guide/goals.md")).toContain("Settings*");
            expect(page("guide/journeys.md")).toMatch(says(words.screensOnly));
        });

        it.each([
            "guide/install-app.md",
            "guide/goals.md",
            "guide/journeys.md",
            "guide/reports.md",
        ])("%s links only to pages and headings that exist", (file) => {
            expect(internalLinks(page(file)).map(problemWith).filter(Boolean)).toEqual([]);
        });
    });

    describe("the Versions guide", () => {
        const guide = () => page("guide/versions.md");

        it("covers reading adoption, the newest version, comparing releases and sending one", () => {
            for (const id of [
                "reading-adoption",
                "the-newest-version",
                "comparing-releases",
                "pre-releases",
                "no-version-recorded",
                "sending-a-version",
            ]) {
                expect(hasHeading(guide(), id), id).toBe(true);
            }
            // A user who updated counts under each version in the table, once in a bucket of the chart.
            expect(guide()).toMatch(says(words.onceADay));
            expect(guide()).toContain("2.5.0-beta.1");
        });

        it("links only to pages and headings that exist", () => {
            expect(internalLinks(guide()).map(problemWith).filter(Boolean)).toEqual([]);
        });
    });

    // Production, staging and development are a project each.
    describe("environments", () => {
        it.each(["guide/projects.md", "guide/install-app.md"])(
            "%s says to make a project per environment, with a snippet for each build tool",
            (file) => {
                const environments = section(page(file), "production-staging-and-development");
                expect(environments).not.toBe("");
                for (const tool of ["xcconfig", "buildConfigField", "import.meta.env"])
                    expect(environments).toContain(tool);
            },
        );
    });

    describe("the App guide", () => {
        const guide = () => page("guide/install-app.md");
        const EXAMPLES =
            "https://github.com/deasil-org/analytics-trend-integrations/tree/main/examples/";

        it("covers each kind of app, the anonymous id, servers and uninstalls", () => {
            for (const id of [
                "ios-and-macos",
                "android",
                "desktop-apps",
                "servers",
                "games",
                "the-anonymous-id",
                "uninstalls",
            ]) {
                expect(hasHeading(guide(), id), id).toBe(true);
            }
            expect(guide()).toContain('"client": "app"');
            expect(guide()).toContain('"location": false');
            expect(guide()).toMatch(/"os"/);
            expect(guide()).toMatch(/"deviceType"/);
            expect(guide()).toMatch(/IDFA/);
            // German joins it as a compound: die Android-ID.
            expect(guide()).toMatch(/Android[ -]ID/);
        });

        // The stores' answers keep the forms' own English names in every
        // language, as the forms show them.
        it("answers the app stores' privacy forms", () => {
            const stores = section(guide(), "app-store-and-google-play-privacy");
            for (const answer of [
                "Identifiers",
                "Coarse Location",
                "Product Interaction",
                "App interactions",
                "Approximate location",
                "Device or other IDs",
            ]) {
                expect(stores).toContain(answer);
            }
            expect(stores).toMatch(words.notLinked);
            expect(stores).toMatch(words.notTracking);
            expect(stores).toMatch(words.notShared);
        });

        it("links all seven runnable examples", () => {
            for (const example of [
                "app-swift",
                "app-kotlin",
                "app-rust",
                "app-tauri",
                "app-dotnet",
                "app-node",
                "app-python",
            ]) {
                expect(guide()).toContain(`](${EXAMPLES}${example})`);
            }
        });

        it("links only to pages and headings that exist", () => {
            expect(internalLinks(guide()).map(problemWith).filter(Boolean)).toEqual([]);
        });
    });

    describe("the guides with examples", () => {
        it("show tracking an event from a bundle, from the script tag and from an extension", () => {
            const events = page("guide/events.md");
            expect(events).toContain("analytics.track(");
            expect(events).toMatch(/window\.analyticsTrend\??\.track\(/);
            expect(events).toContain("trackFromContentScript(");
            expect(events).toContain(`](${p}/guide/naming`);
        });

        it("show a goal of every kind", () => {
            const goals = page("guide/goals.md");
            for (const example of [
                "newsletter_signup",
                "affiliate_click",
                "/thank-you",
                "/recipes/*",
                "outbound_click",
            ]) {
                expect(goals).toContain(example);
            }
            expect(goals).toMatch(says(words.upTo20));
        });

        it("walk through a funnel, its windows and the steps it withholds", () => {
            const funnels = page("guide/funnels.md");
            for (const text of [...words.windows, words.fewerThan5])
                expect(funnels).toMatch(says(text));
            expect(funnels).toContain(`](${p}/guide/goals`);
        });

        it("walk through a journey in each of its modes, on a website and an extension", () => {
            const journeys = page("guide/journeys.md");
            for (const id of ["from-entry", "after-a-step", "before-a-step"])
                expect(hasHeading(journeys, id), id).toBe(true);
            expect(journeys).toContain("popup_opened");
            for (const text of [words.thirtyMinutes, words.fewerThan5])
                expect(journeys).toMatch(says(text));
            expect(journeys).toContain(`](${p}/guide/goals`);
        });

        it("are linked from the reports guide", () => {
            const reports = page("guide/reports.md");
            for (const link of [
                "/guide/events",
                "/guide/goals",
                "/guide/funnels",
                "/guide/journeys",
            ])
                expect(reports).toContain(`](${p}${link}`);
        });

        it.each([
            "guide/events.md",
            "guide/goals.md",
            "guide/funnels.md",
            "guide/journeys.md",
            "guide/reports.md",
        ])("%s links only to pages and headings that exist", (file) => {
            expect(internalLinks(page(file)).map(problemWith).filter(Boolean)).toEqual([]);
        });
    });
});
