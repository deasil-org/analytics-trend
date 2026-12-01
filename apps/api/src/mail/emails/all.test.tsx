import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { allMails, HOSTILE } from "./all-mails.ts";
import { LIGHT } from "./parts.tsx";
import { axeViolations, renderEmail } from "./render-test.ts";

// Every email the product sends, each with a hostile name wherever a name can
// go. These hold for all of them at once, so a new
// email inherits the checks by being added here.

const ALL = allMails();

describe.each(ALL)("the %s email", (_name, mail) => {
    it("has a design to send beside its text", () => {
        expect(mail.email).toBeDefined();
        expect(mail.text.length).toBeGreaterThan(0);
    });

    it("loads nothing from anywhere", async () => {
        const { html, document } = await renderEmail(mail.email!);
        const sources = [...document.querySelectorAll("[src], [srcset]")].map(
            (el) => el.getAttribute("src") ?? el.getAttribute("srcset"),
        );
        expect(sources).toEqual(["cid:logo@analyticstrend"]);
        expect(html).not.toMatch(/url\(/i);
        expect(html).not.toMatch(/@import/i);
        expect(document.querySelectorAll("link")).toHaveLength(0);
        for (const a of document.querySelectorAll("a"))
            expect(a.getAttribute("href")).not.toMatch(/utm_/i);
    });

    it("shows every name as text, never as markup", async () => {
        const { document } = await renderEmail(mail.email!);
        expect(document.querySelectorAll("img")).toHaveLength(1);
        expect(document.querySelector("[onerror]")).toBeNull();
    });

    // Dark mode switches colours by class (parts.tsx), so a colour written
    // inline on an element without one stays light on a dark page.
    it("lets dark mode reach every coloured element", async () => {
        const { document } = await renderEmail(mail.email!);
        const light = Object.values(LIGHT).map((colour) => colour.toLowerCase());
        const stuck = [...document.querySelectorAll("[style]")].filter((el) => {
            const style = el.getAttribute("style")!.toLowerCase();
            const coloured = light.some((colour) =>
                new RegExp(`(^|;)\\s*(background-)?color:\\s*${colour}`).test(style),
            );
            return coloured && ![...el.classList].some((name) => name.startsWith("at-"));
        });
        expect(
            stuck.map(
                (el) =>
                    `<${el.tagName.toLowerCase()} style="${el.getAttribute("style")!.slice(0, 60)}">`,
            ),
        ).toEqual([]);
    });

    it("has a title, one heading and no accessibility violations", async () => {
        const { html, document } = await renderEmail(mail.email!);
        expect(document.title).not.toBe("");
        expect(document.querySelectorAll("h1")).toHaveLength(1);
        expect(await axeViolations(html)).toEqual([]);
    });
});

it("carries the hostile names as text where they appear", async () => {
    for (const name of [
        "invitation",
        "domain declined",
        "no events",
        "usage over",
        "billing stopped",
        "weekly report",
    ]) {
        const { document } = await renderEmail(ALL.find(([n]) => n === name)![1].email!);
        expect(document.body.textContent, name).toContain(HOSTILE);
    }
});

it("never writes raw HTML in a template", () => {
    const dir = path.dirname(fileURLToPath(import.meta.url));
    for (const file of readdirSync(dir).filter(
        (name) => name.endsWith(".tsx") && !name.endsWith(".test.tsx"),
    )) {
        expect(readFileSync(path.join(dir, file), "utf8"), file).not.toContain(
            "dangerouslySetInnerHTML",
        );
    }
});

it("keeps the confirmation emails free of anything a person typed", async () => {
    for (const name of ["confirmation", "late confirmation"]) {
        const { document } = await renderEmail(ALL.find(([n]) => n === name)![1].email!);
        expect(document.body.textContent, name).not.toContain("Tom");
    }
});
