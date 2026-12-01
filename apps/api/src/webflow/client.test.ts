import { describe, expect, it } from "vitest";
import {
    applyScript,
    authorizedSite,
    ensureRegistered,
    exchangeWebflowCode,
    installedScript,
    removeScript,
    revokeWebflow,
    webflowConfigured,
    WebflowError,
} from "./client.ts";
import { FAKE_TOKEN, fakeWebflow } from "./fake.test-helpers.ts";
import { WEBFLOW_SCRIPT } from "./script.ts";

// The Webflow Data API as the app uses it:
// one site, one registered script, applied with the write key as an
// attribute, and nobody else's code touched.

const KEY = "wk_0123456789abcdef0123456789abcdef";
const env = {
    WEBFLOW_CLIENT_ID: "client-1",
    WEBFLOW_CLIENT_SECRET: "secret-1",
} as NodeJS.ProcessEnv;
const OTHER_APP = {
    id: "cms_slider",
    location: "footer" as const,
    version: "1.2.0",
    attributes: { "data-speed": "fast" },
};

describe("the Webflow client", () => {
    it("is set up only with both credentials", () => {
        expect(webflowConfigured(env)).toBe(true);
        expect(webflowConfigured({ WEBFLOW_CLIENT_ID: "client-1" } as NodeJS.ProcessEnv)).toBe(
            false,
        );
    });

    // Webflow's own Install button, and the Marketplace with it, send people to
    // an authorization link that names no redirect, and Webflow then refuses an
    // exchange that names one. A link that does name it needs it in the exchange.
    it("exchanges a code from Webflow's Install button, whose link names no redirect, without one", async () => {
        const webflow = fakeWebflow({ linkRedirect: null });
        expect(
            await exchangeWebflowCode(
                "code-1",
                "https://analyticstrend.com/webflow",
                webflow.fetch,
                env,
            ),
        ).toBe(FAKE_TOKEN);
        expect(webflow.state.exchanged).toHaveLength(1);
        expect(webflow.state.exchanged[0]).toEqual({
            code: "code-1",
            client_id: "client-1",
            client_secret: "secret-1",
            grant_type: "authorization_code",
        });
    });

    it("exchanges a code from a link that named the redirect, naming it once asking without it is refused", async () => {
        const webflow = fakeWebflow({ linkRedirect: "https://analyticstrend.com/webflow" });
        expect(
            await exchangeWebflowCode(
                "code-1",
                "https://analyticstrend.com/webflow",
                webflow.fetch,
                env,
            ),
        ).toBe(FAKE_TOKEN);
        expect(webflow.state.exchanged.map((sent) => sent.redirect_uri)).toEqual([
            undefined,
            "https://analyticstrend.com/webflow",
        ]);
    });

    it("refuses a code Webflow refuses both ways", async () => {
        const webflow = fakeWebflow({ failExchange: 400 });
        await expect(
            exchangeWebflowCode("code-1", "https://analyticstrend.com/webflow", webflow.fetch, env),
        ).rejects.toMatchObject({ kind: "auth" });
        expect(webflow.state.exchanged).toHaveLength(2);
    });

    it("asks once when Webflow fails rather than refuses", async () => {
        const webflow = fakeWebflow({ failExchange: 502 });
        await expect(
            exchangeWebflowCode("code-1", "https://analyticstrend.com/webflow", webflow.fetch, env),
        ).rejects.toMatchObject({ kind: "other" });
        expect(webflow.state.exchanged).toHaveLength(1);
    });

    it("finds the one site the consent gave", async () => {
        expect(await authorizedSite(FAKE_TOKEN, fakeWebflow().fetch)).toEqual({
            id: "site-1",
            name: "Acme Bakery",
        });
    });

    // Webflow's introspection can name no site for a consent that gave one;
    // the sites the token reaches are then the answer.
    it("finds the site in the token's site list when introspection names none", async () => {
        const webflow = fakeWebflow({ siteIds: [], listedSites: ["site-9"] });
        expect(await authorizedSite(FAKE_TOKEN, webflow.fetch)).toEqual({
            id: "site-9",
            name: "Acme Bakery",
        });
        expect(webflow.state.calls).toContain("GET /v2/sites");
    });

    it("refuses a consent that gave more than one site, or none, saying how many each answer named", async () => {
        await expect(
            authorizedSite(FAKE_TOKEN, fakeWebflow({ siteIds: ["a", "b"] }).fetch),
        ).rejects.toMatchObject({
            kind: "sites",
            message: "webflow sites (introspect 2, listed 2)",
        });
        await expect(
            authorizedSite(FAKE_TOKEN, fakeWebflow({ siteIds: [] }).fetch),
        ).rejects.toMatchObject({
            kind: "sites",
            message: "webflow sites (introspect 0, listed 0)",
        });
    });

    it("registers the hosted script once, with its integrity hash", async () => {
        const webflow = fakeWebflow();
        const id = await ensureRegistered(FAKE_TOKEN, "site-1", webflow.fetch);
        expect(webflow.state.registered).toEqual([
            {
                id,
                displayName: "AnalyticsTrend",
                version: WEBFLOW_SCRIPT.version,
                hostedLocation: WEBFLOW_SCRIPT.src,
                integrityHash: WEBFLOW_SCRIPT.integrity,
                canCopy: false,
            },
        ]);
    });

    // Webflow answers 404, not an empty list, for a site with no scripts registered.
    it("registers ours on a site with no scripts registered yet", async () => {
        const webflow = fakeWebflow({ noRegisteredScripts: true });
        expect(await ensureRegistered(FAKE_TOKEN, "site-1", webflow.fetch)).toBe("analyticstrend");
        expect(webflow.state.calls).toContain("POST /v2/sites/site-1/registered_scripts/hosted");
    });

    // The log names the call and Webflow's reason, never a Webflow id.
    it("says which call Webflow refused and why, with ids masked", async () => {
        const webflow = fakeWebflow({ failPut: 400 });
        await expect(
            applyScript(
                FAKE_TOKEN,
                "64b5f0c8c9e1c9d440e8d8c3",
                "analyticstrend",
                KEY,
                webflow.fetch,
            ),
        ).rejects.toMatchObject({
            message:
                'webflow other 400 (PUT /sites/:site/custom_code answered validation_error: Validation Error [{"param":"scripts","description":"site :id refuses it"}])',
        });
    });

    it("reuses a registered script of the same version", async () => {
        const webflow = fakeWebflow({
            registered: [
                {
                    id: "analyticstrend",
                    displayName: "AnalyticsTrend",
                    version: WEBFLOW_SCRIPT.version,
                    hostedLocation: WEBFLOW_SCRIPT.src,
                    integrityHash: WEBFLOW_SCRIPT.integrity,
                },
            ],
        });
        expect(await ensureRegistered(FAKE_TOKEN, "site-1", webflow.fetch)).toBe("analyticstrend");
        expect(webflow.state.calls).not.toContain(
            "POST /v2/sites/site-1/registered_scripts/hosted",
        );
    });

    it("applies one AnalyticsTrend script and keeps other apps' code", async () => {
        const webflow = fakeWebflow({
            applied: [
                OTHER_APP,
                {
                    id: "analyticstrend",
                    location: "header",
                    version: "0.6.0",
                    attributes: { "data-write-key": "wk_old" },
                },
            ],
        });
        await applyScript(FAKE_TOKEN, "site-1", "analyticstrend", KEY, webflow.fetch);
        expect(webflow.state.puts.at(-1)).toEqual([
            OTHER_APP,
            {
                id: "analyticstrend",
                location: "header",
                version: WEBFLOW_SCRIPT.version,
                attributes: { "data-write-key": KEY },
            },
        ]);
        expect(await installedScript(FAKE_TOKEN, "site-1", webflow.fetch)).toEqual({
            key: KEY,
            linkEvents: false,
        });

        // Again, as Change does: still exactly one of ours.
        await applyScript(
            FAKE_TOKEN,
            "site-1",
            "analyticstrend",
            "wk_ffffffffffffffffffffffffffffffff",
            webflow.fetch,
        );
        expect(
            webflow.state.applied.filter((script) => script.id === "analyticstrend"),
        ).toHaveLength(1);
        expect(webflow.state.applied[0]).toEqual(OTHER_APP);
    });

    // Link clicks and downloads, as the WordPress plugin turns them on: both
    // attributes, only when asked, and read back for Change.
    it("turns on link clicks and downloads only when asked, and reads the choice back", async () => {
        const webflow = fakeWebflow();
        await applyScript(FAKE_TOKEN, "site-1", "analyticstrend", KEY, webflow.fetch, {
            linkEvents: true,
        });
        expect(webflow.state.puts.at(-1)).toEqual([
            {
                id: "analyticstrend",
                location: "header",
                version: WEBFLOW_SCRIPT.version,
                attributes: {
                    "data-write-key": KEY,
                    "data-outbound-links": "true",
                    "data-file-downloads": "true",
                },
            },
        ]);
        expect(await installedScript(FAKE_TOKEN, "site-1", webflow.fetch)).toEqual({
            key: KEY,
            linkEvents: true,
        });

        // Changed again with the box cleared: the attributes go.
        await applyScript(FAKE_TOKEN, "site-1", "analyticstrend", KEY, webflow.fetch, {
            linkEvents: false,
        });
        expect(webflow.state.applied[0]?.attributes).toEqual({ "data-write-key": KEY });
        expect(await installedScript(FAKE_TOKEN, "site-1", webflow.fetch)).toEqual({
            key: KEY,
            linkEvents: false,
        });
    });

    // Webflow answers 404, not an empty list, for a site no app has put code on.
    it("reads a site with no custom code yet as having none, and adds ours to it", async () => {
        const webflow = fakeWebflow({ noCustomCode: true });
        expect(await installedScript(FAKE_TOKEN, "site-1", webflow.fetch)).toBeNull();
        await applyScript(FAKE_TOKEN, "site-1", "analyticstrend", KEY, webflow.fetch);
        expect(webflow.state.puts.at(-1)).toEqual([
            {
                id: "analyticstrend",
                location: "header",
                version: WEBFLOW_SCRIPT.version,
                attributes: { "data-write-key": KEY },
            },
        ]);
    });

    it("removes ours and keeps the rest", async () => {
        const webflow = fakeWebflow({
            applied: [
                OTHER_APP,
                {
                    id: "analyticstrend",
                    location: "header",
                    version: "0.8.0",
                    attributes: { "data-write-key": KEY },
                },
            ],
        });
        await removeScript(FAKE_TOKEN, "site-1", webflow.fetch);
        expect(webflow.state.applied).toEqual([OTHER_APP]);
        expect(await installedScript(FAKE_TOKEN, "site-1", webflow.fetch)).toBeNull();
    });

    it("says Webflow failed when it refuses the change", async () => {
        const webflow = fakeWebflow({ failPut: 500 });
        await expect(
            applyScript(FAKE_TOKEN, "site-1", "analyticstrend", KEY, webflow.fetch),
        ).rejects.toBeInstanceOf(WebflowError);
    });

    it("revokes the token, and never throws doing so", async () => {
        const webflow = fakeWebflow();
        await revokeWebflow(FAKE_TOKEN, webflow.fetch, env);
        expect(webflow.state.revoked).toEqual([FAKE_TOKEN]);
        await expect(
            revokeWebflow(
                FAKE_TOKEN,
                (async () => {
                    throw new Error("offline");
                }) as typeof fetch,
                env,
            ),
        ).resolves.toBeUndefined();
    });
});
