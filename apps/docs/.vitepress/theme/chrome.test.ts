import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import config from "../config.ts";
import { SITE_URL } from "./site-url.ts";
import { CATALOGS } from "../i18n/index.ts";
import { DOCS_LANDING_SCRIPT } from "../../../web/app/i18n/landing.ts";

// The docs' header and footer, added through the
// default theme's slots rather than by replacing its components.
const read = (file: string) => readFileSync(join(import.meta.dirname, file), "utf8");
const theme = read("index.ts");

describe("the docs header", () => {
    it("fills the default theme's header slots, in the bar and in the narrow-screen menu", () => {
        for (const slot of [
            "nav-bar-title-after",
            "nav-bar-content-after",
            "nav-screen-content-after",
        ]) {
            expect(theme).toContain(`"${slot}"`);
        }
    });

    it("marks the docs beside the logo", () => {
        expect(read("NavDocsChip.vue")).toMatch(/>\s*\{\{ t\("docsChip"\) \}\}\s*</);
        expect(CATALOGS.en.docsChip).toBe("Docs");
    });

    it("offers signing in and signing up on the website", () => {
        const actions = read("NavActions.vue");
        expect(actions).toMatch(/:href="site\('\/login'\)"[^>]*>\s*\{\{ t\("signIn"\) \}\}\s*</);
        expect(actions).toMatch(
            /:href="site\('\/signup'\)"[^>]*>\s*\{\{ t\("getStarted"\) \}\}\s*</,
        );
        expect([CATALOGS.en.signIn, CATALOGS.en.getStarted]).toEqual(["Sign in", "Get started"]);
        // A page of the website, in the docs page's language (i18n/use.ts).
        expect(readFileSync(join(import.meta.dirname, "..", "i18n", "use.ts"), "utf8")).toContain(
            "`${SITE_URL}${localizePath(path, locale.value)}`",
        );
        expect(actions).toContain("<LanguageSelect");
    });

    // The docs share the website's origin, and VitePress's router takes every
    // same-origin link without a target as a docs page, so a link to /login
    // opened the docs' "page not found". A target leaves the link to the
    // browser; _self keeps it in the same tab.
    it("lets every link to the website leave the docs", () => {
        for (const file of ["NavActions.vue", "SiteFooter.vue"]) {
            const links =
                read(file)
                    .match(/<a [^>]*site\(/g)
                    ?.map((start) => read(file).slice(read(file).indexOf(start)).split(">")[0]!) ??
                [];
            expect(links.length, file).toBeGreaterThan(0);
            for (const link of links) expect(link, file).toContain('target="_self"');
        }
    });

    // The logo is the website's, so it goes to the website's home page, not the
    // docs', leaving the docs as the links above do.
    it("takes the logo to the website's home page", async () => {
        const { default: config } = await import("../config.ts");
        expect(config.themeConfig?.logoLink).toEqual({
            link: "https://analyticstrend.com/",
            target: "_self",
        });
    });

    // The same page in each language, each named
    // in its own language, and the choice kept in the browser and given to a
    // signed-in login, as the website's switcher does.
    it("offers the same page in every language, and remembers the choice", () => {
        const select = read("LanguageSelect.vue");
        expect(select).not.toContain("aria-disabled");
        expect(select).toContain("LOCALE_NAMES[each]");
        expect(select).toContain(':hreflang="each"');
        expect(select).toContain(':lang="each"');
        expect(select).toContain("languageHref(page.value, each)");
        expect(select).toContain("storeLanguage(");
        expect(select).toMatch(/fetch\("\/language", \{\s*method: "POST",\s*keepalive: true/);
    });

    // One switcher: VitePress draws its own once there are locales.
    it("hides VitePress's own language menu", () => {
        // Specific enough to outrank VitePress's own scoped rule, which shows it.
        expect(read("header.css")).toMatch(
            /\.VPNav \.VPNavBar \.VPNavBarTranslations,\s*\.VPNav \.VPNavScreen \.VPNavScreenTranslations\s*\{\s*display: none;/,
        );
    });

    it("lands a reader in their language before the first paint", async () => {
        const { default: config } = await import("../config.ts");
        const scripts = (config.head ?? [])
            .filter(([tag]) => tag === "script")
            .map((entry) => entry[2]);
        expect(scripts[0]).toBe(DOCS_LANDING_SCRIPT);
    });
});

describe("the docs footer", () => {
    const footer = read("SiteFooter.vue");

    it("is the theme's own, on every page, sidebar or not", () => {
        expect(theme).toContain('"layout-bottom"');
        expect(config.themeConfig?.footer).toBeUndefined();
    });

    // The DB-IP credit is required by the CC BY 4.0 licence on the country
    // database the collector reads (apps/api/scripts/fetch-geoip.mjs).
    it("credits DB-IP, with a link", () => {
        expect(footer).toMatch(
            /\{\{ geolocation\[0\] \}\}<a href="https:\/\/db-ip\.com">DB-IP<\/a\s*>\{\{ geolocation\[1\] \}\}/,
        );
        expect(CATALOGS.en.footerGeolocation).toBe("IP geolocation by {dbip}.");
    });

    it("does not lead with where the data is hosted", () => {
        expect(footer).not.toMatch(/canada/i);
    });

    // The website's contact address, shown as the website shows it: the website's three images, the address put together only
    // when asked for, so the page's HTML holds no address and no mailto.
    it("offers the contact address without putting it in the HTML", () => {
        expect(footer).toContain("<ContactEmail");
        const contact = read("ContactEmail.vue");
        expect(contact).not.toContain("mailto:");
        expect(contact).not.toMatch(/info.{0,40}analyticstrend\.com/);
        expect(contact).toMatch(/role="button"/);
        expect(contact).toMatch(/tabindex="0"/);
        for (const image of ["info", "at", "domain"])
            expect(contact).toContain(`/contact/${image}.png`);
        expect(contact).toContain('alt=""');
    });

    it("links the website's terms and privacy policy", () => {
        expect(footer).toContain(`:href="site('/terms')"`);
        expect(footer).toContain(`:href="site('/privacy')"`);
    });

    // Every deployed build links the live site; only a local copy, given
    // VITE_SITE_URL, links its own.
    it("links the live site unless a local copy says otherwise", () => {
        expect(SITE_URL).toBe("https://analyticstrend.com");
    });
});
