import { afterEach, describe, expect, it } from "vitest";
import { buildApp } from "../app.ts";
import { siteInfo } from "./site.ts";

const SELF_HOSTED = {
    EDITION: "",
    APP_URL: "https://analytics.example.org",
    ORGANISATION_NAME: "Example Org",
    TERMS_URL: "https://example.org/terms",
    PRIVACY_URL: "https://example.org/privacy",
};

describe("siteInfo", () => {
    it("describes analyticstrend.com", () => {
        expect(siteInfo({ EDITION: "hosted", DEMO: "on" })).toEqual({
            edition: "hosted",
            demo: true,
            address: null,
            organisation: null,
            terms: null,
            brand: null,
            integrations: { webflow: false, google: false },
        });
    });

    it("describes a self-hosted copy with its own name and terms", () => {
        const site = siteInfo(SELF_HOSTED);
        expect(site.edition).toBe("self-hosted");
        expect(site.demo).toBe(false);
        expect(site.organisation).toBe("Example Org");
        expect(site.address).toBe("https://analytics.example.org");
        expect(site.terms).toEqual({
            terms: "https://example.org/terms",
            privacy: "https://example.org/privacy",
        });
    });

    it("gives no terms unless both addresses are set", () => {
        expect(siteInfo({ ...SELF_HOSTED, PRIVACY_URL: "" }).terms).toBeNull();
        expect(siteInfo({ ...SELF_HOSTED, TERMS_URL: undefined }).terms).toBeNull();
    });

    it("gives the hosted edition no organisation or terms of a host's", () => {
        const site = siteInfo({ ...SELF_HOSTED, EDITION: "hosted" });
        expect(site.organisation).toBeNull();
        expect(site.terms).toBeNull();
    });

    it("offers an integration only with both of its credentials", () => {
        expect(siteInfo({ WEBFLOW_CLIENT_ID: "id" }).integrations.webflow).toBe(false);
        expect(
            siteInfo({ WEBFLOW_CLIENT_ID: "id", WEBFLOW_CLIENT_SECRET: "secret" }).integrations
                .webflow,
        ).toBe(true);
        expect(siteInfo({ GOOGLE_CLIENT_ID: "id" }).integrations.google).toBe(false);
        expect(
            siteInfo({ GOOGLE_CLIENT_ID: "id", GOOGLE_CLIENT_SECRET: "secret" }).integrations
                .google,
        ).toBe(true);
    });

    it("names no analyticstrend.com address for a self-hosted copy", () => {
        expect(JSON.stringify(siteInfo(SELF_HOSTED))).not.toContain("analyticstrend.com");
    });
});

describe("GET /api/site", () => {
    const app = buildApp({ sendMail: async () => "sent" });
    const saved = {
        EDITION: process.env.EDITION,
        ORGANISATION_NAME: process.env.ORGANISATION_NAME,
    };
    afterEach(() => {
        for (const [name, value] of Object.entries(saved)) {
            if (value === undefined) delete process.env[name];
            else process.env[name] = value;
        }
    });

    it("answers anyone, cacheably, with the server's own settings", async () => {
        process.env.EDITION = "";
        process.env.ORGANISATION_NAME = "Example Org";
        const response = await app.inject({ method: "GET", url: "/api/site" });
        expect(response.statusCode).toBe(200);
        expect(response.headers["cache-control"]).toBe("public, max-age=60");
        expect(response.json()).toMatchObject({
            edition: "self-hosted",
            organisation: "Example Org",
        });
    });
});
