import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { allMails } from "./all-mails.ts";
import { mailSite } from "./parts.tsx";
import { renderEmail } from "./render-test.ts";

// A self-hosted copy's emails come from that copy: its address and its name in
// every footer, and no analyticstrend.com anywhere but a link to the docs.

const SELF_HOSTED = { APP_URL: "https://analytics.example.org", ORGANISATION_NAME: "Example Org" };
const saved: Record<string, string | undefined> = {};

describe("mailSite", () => {
    it("is analyticstrend.com for the hosted edition", () => {
        expect(mailSite({ EDITION: "hosted" }, "en")).toEqual({
            href: "https://analyticstrend.com",
            label: "analyticstrend.com",
        });
        expect(mailSite({ EDITION: "hosted" }, "fr")).toEqual({
            href: "https://analyticstrend.com/fr",
            label: "analyticstrend.com",
        });
    });

    it("is the copy's own address and name when self-hosted", () => {
        expect(mailSite(SELF_HOSTED, "fr")).toEqual({
            href: "https://analytics.example.org",
            label: "Example Org",
        });
    });
});

describe.each(allMails().map(([name]) => name))("the %s email, self-hosted", (name) => {
    beforeEach(() => {
        for (const key of ["EDITION", ...Object.keys(SELF_HOSTED)]) saved[key] = process.env[key];
        Object.assign(process.env, { EDITION: "", ...SELF_HOSTED });
    });
    afterEach(() => {
        for (const [key, value] of Object.entries(saved)) {
            if (value === undefined) delete process.env[key];
            else process.env[key] = value;
        }
    });

    it("no Deasil address in self-hosted mail", async () => {
        const mail = allMails().find(([each]) => each === name)![1];
        const { html } = await renderEmail(mail.email!);
        const ours = (
            html.match(/https?:\/\/(?:[a-z0-9-]+\.)*analyticstrend\.com[^"'\s<]*/gi) ?? []
        ).filter((url) => !/analyticstrend\.com\/docs\b/.test(url));
        expect(ours).toEqual([]);
        expect(html).not.toMatch(/>\s*analyticstrend\.com\s*</);
        // Where an email says who sent it, it names this copy. The notices' footer
        // (unsubscribe, preferences) names no sender at all.
        if (html.includes("Sent by")) expect(html).toContain("Example Org");
        // The docs are the one exception, in the text as in the HTML: a self-hosted copy doesn't serve them.
        expect(mail.text.replace(/https:\/\/analyticstrend\.com\/docs\b\S*/g, "")).not.toContain(
            "analyticstrend.com",
        );
    });
});
