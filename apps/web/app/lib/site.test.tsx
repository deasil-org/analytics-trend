import { render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { brandStyle, HOSTED_SITE, SiteProvider, useSite } from "./site.tsx";

// The real one: every other test is given analyticstrend.com (vitest.setup.ts).
const { loadSite, resetSiteCache } =
    await vi.importActual<typeof import("./site.server.ts")>("./site.server.ts");
import { SELF_HOSTED_SITE } from "./test-fixtures.ts";

const PALETTE = {
    brand: "#0a7d4f",
    onBrand: "#ffffff",
    accent: "#0a7d4f",
    accentHover: "#075c3a",
    accentText: "#ffffff",
    accentSoft: "#e3f1eb",
    accentSoftText: "#075c3a",
};

afterEach(() => {
    vi.unstubAllGlobals();
    resetSiteCache();
});

describe("loadSite", () => {
    it("asks the API once a minute", async () => {
        const fetch = vi.fn(async () => Response.json(SELF_HOSTED_SITE));
        vi.stubGlobal("fetch", fetch);
        expect(await loadSite()).toEqual(SELF_HOSTED_SITE);
        expect(await loadSite()).toEqual(SELF_HOSTED_SITE);
        expect(fetch).toHaveBeenCalledOnce();
    });

    it("is unknown, not self-hosted, when the API has never answered", async () => {
        vi.stubGlobal(
            "fetch",
            vi.fn(async () => {
                throw new Error("down");
            }),
        );
        expect(await loadSite()).toBeNull();
    });

    it("keeps its last answer when the API stops answering", async () => {
        vi.stubGlobal(
            "fetch",
            vi.fn(async () => Response.json(SELF_HOSTED_SITE)),
        );
        await loadSite(0);
        vi.stubGlobal(
            "fetch",
            vi.fn(async () => {
                throw new Error("down");
            }),
        );
        expect(await loadSite(120_000)).toEqual(SELF_HOSTED_SITE);
    });

    it("gives up on an API that does not answer", async () => {
        const hung = vi.fn(
            (_input: unknown, init?: RequestInit) =>
                new Promise<Response>((_resolve, reject) =>
                    init?.signal?.addEventListener("abort", () => reject(new Error("aborted"))),
                ),
        );
        vi.stubGlobal("fetch", hung);
        const started = Date.now();
        expect(await loadSite(Date.now(), 50)).toBeNull();
        expect(Date.now() - started).toBeLessThan(2_000);
    });
});

describe("brandStyle", () => {
    it("is nothing for our own look", () => {
        expect(brandStyle(HOSTED_SITE)).toBe("");
        expect(brandStyle({ ...SELF_HOSTED_SITE, brand: null })).toBe("");
    });

    it("sets the accent in the themes the host's colour passed", () => {
        const css = brandStyle({
            ...SELF_HOSTED_SITE,
            brand: { logo: null, logoDark: null, light: PALETTE, dark: null },
        });
        expect(css).toContain("--accent: #0a7d4f");
        expect(css).toContain(':root[data-theme="light"]');
        expect(css).not.toContain('[data-theme="dark"]');
    });

    it("writes nothing that is not a colour", () => {
        const css = brandStyle({
            ...SELF_HOSTED_SITE,
            brand: {
                logo: null,
                logoDark: null,
                light: { ...PALETTE, accent: "red;}body{display:none" },
                dark: null,
            },
        });
        expect(css).toBe("");
    });
});

describe("useSite", () => {
    function Edition() {
        return <span>{useSite().edition}</span>;
    }

    it("is analyticstrend.com outside a provider, as every page test is", () => {
        expect(render(<Edition />).container.textContent).toBe("hosted");
    });

    it("is what the root gives it", () => {
        expect(
            render(
                <SiteProvider site={SELF_HOSTED_SITE}>
                    <Edition />
                </SiteProvider>,
            ).container.textContent,
        ).toBe("self-hosted");
    });
});
