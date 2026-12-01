import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { buildApp } from "../app.ts";
import { brandInfo, brandPalette, contrastRatio, SURFACES, type Palette } from "./brand.ts";

// A self-hosted copy may bring its own logo and main colour. A colour is used
// only when every pairing it makes stays as readable as ours must be
// (apps/web/app/styles/contrast.test.ts); otherwise ours is kept.

const SELF = { EDITION: "" };
const dir = mkdtempSync(path.join(tmpdir(), "brand-"));
const svg = path.join(dir, "logo.svg");
writeFileSync(
    svg,
    '<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"><rect width="10" height="10"/></svg>',
);
const exe = path.join(dir, "logo.exe");
writeFileSync(exe, "MZ");

function readable(palette: Palette, theme: "light" | "dark") {
    const surface = SURFACES[theme].surface;
    expect(contrastRatio(palette.onBrand, palette.brand)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(palette.accentText, palette.accent)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(palette.accentText, palette.accentHover)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(palette.accentSoftText, palette.accentSoft)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(palette.accentHover, palette.accentSoft)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(palette.accent, surface)).toBeGreaterThanOrEqual(3);
}

describe("brandPalette", () => {
    it("makes a readable palette from our own colour", () => {
        const light = brandPalette("#6a4cff", "light");
        expect(light).not.toBeNull();
        readable(light!, "light");
        expect(light!.accent).toBe("#6a4cff");
    });

    it("refuses a colour no text can be read on, against white", () => {
        expect(brandPalette("#ffff00", "light")).toBeNull();
    });
});

describe("brandInfo", () => {
    it("is null for analyticstrend.com, whatever is set", () => {
        expect(brandInfo({ EDITION: "hosted", BRAND_COLOUR: "#0a7d4f" }, () => {})).toBeNull();
    });

    it("is null when the host sets nothing: ours", () => {
        expect(brandInfo(SELF, () => {})).toBeNull();
    });

    it("uses a readable colour in each theme it passes", () => {
        const warn = vi.fn();
        const info = brandInfo({ ...SELF, BRAND_COLOUR: "#0a7d4f" }, warn)!;
        expect(info.light).not.toBeNull();
        readable(info.light!, "light");
        if (info.dark) readable(info.dark, "dark");
    });

    it("a colour that fails contrast is ignored", () => {
        const warn = vi.fn();
        const info = brandInfo({ ...SELF, BRAND_COLOUR: "#ffff00" }, warn)!;
        expect(info.light).toBeNull();
        expect(warn).toHaveBeenCalledOnce();
        expect(warn.mock.calls[0]![0]).toContain("BRAND_COLOUR");
    });

    it("ignores a colour that is not one, and says so", () => {
        const warn = vi.fn();
        const info = brandInfo({ ...SELF, BRAND_COLOUR: "nonsense" }, warn)!;
        expect(info.light).toBeNull();
        expect(info.dark).toBeNull();
        expect(warn).toHaveBeenCalledOnce();
    });

    it("serves a logo file from this server", () => {
        expect(brandInfo({ ...SELF, BRAND_LOGO: svg }, () => {})!.logo).toBe("/api/brand/logo");
        expect(brandInfo({ ...SELF, BRAND_LOGO_DARK: svg }, () => {})!.logoDark).toBe(
            "/api/brand/logo-dark",
        );
    });

    // The dashboard's Content Security Policy loads images from itself only,
    // so a logo elsewhere would be a broken image; and a viewer's browser,
    // signed out on the sign-in page included, would contact a third party.
    it("refuses a logo at an address elsewhere, and says why", () => {
        const warn = vi.fn();
        const info = brandInfo({ ...SELF, BRAND_LOGO: "https://example.org/logo.svg" }, warn);
        expect(info?.logo ?? null).toBeNull();
        expect(warn).toHaveBeenCalledOnce();
        expect(warn.mock.calls[0]![0]).toContain("/brand/");
    });

    it("refuses a logo that is not an svg, png or webp, or is missing", () => {
        const warn = vi.fn();
        expect(brandInfo({ ...SELF, BRAND_LOGO: exe }, warn)?.logo ?? null).toBeNull();
        expect(
            brandInfo({ ...SELF, BRAND_LOGO: path.join(dir, "missing.svg") }, warn)?.logo ?? null,
        ).toBeNull();
        expect(warn).toHaveBeenCalledTimes(2);
    });
});

describe("GET /api/brand/logo", () => {
    const app = buildApp({ sendMail: async () => "sent" });
    // Plugins register when the app gets ready, and the brand is read then.
    beforeAll(async () => {
        const saved = process.env.EDITION;
        process.env.EDITION = "";
        process.env.BRAND_LOGO = svg;
        try {
            await app.ready();
        } finally {
            process.env.EDITION = saved;
            delete process.env.BRAND_LOGO;
        }
    });
    afterAll(() => app.close());

    it("serves the host's logo, as an image that runs nothing", async () => {
        const response = await app.inject({ method: "GET", url: "/api/brand/logo" });
        expect(response.statusCode).toBe(200);
        expect(response.headers["content-type"]).toBe("image/svg+xml");
        expect(response.headers["content-security-policy"]).toContain("default-src 'none'");
        expect(response.headers["x-content-type-options"]).toBe("nosniff");
        expect(response.body).toContain("<svg");
    });

    it("serves the logo it checked at start, even if the file changes after", async () => {
        writeFileSync(svg, "<svg>changed</svg>");
        try {
            expect((await app.inject({ method: "GET", url: "/api/brand/logo" })).body).toContain(
                "<rect",
            );
        } finally {
            writeFileSync(
                svg,
                '<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"><rect width="10" height="10"/></svg>',
            );
        }
    });

    it("is a 404 for the dark logo nobody set", async () => {
        expect((await app.inject({ method: "GET", url: "/api/brand/logo-dark" })).statusCode).toBe(
            404,
        );
    });
});
