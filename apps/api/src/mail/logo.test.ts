import { inflateSync } from "node:zlib";
import { describe, expect, it } from "vitest";
import { LOGO_CID, logoPng } from "./logo.ts";

// Reads one pixel back out of the PNG: rows are a filter byte, then RGBA.
function pixel(png: Buffer, x: number, y: number): number[] {
    const size = png.readUInt32BE(16);
    const idat = png.subarray(png.indexOf("IDAT") + 4, png.indexOf("IEND") - 8);
    const raw = inflateSync(idat);
    const at = y * (size * 4 + 1) + 1 + x * 4;
    return [...raw.subarray(at, at + 4)];
}

describe("the email logo", () => {
    const png = logoPng();

    it("is a 56 by 56 PNG with an alpha channel", () => {
        expect(png.subarray(0, 8)).toEqual(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
        expect(png.readUInt32BE(16)).toBe(56);
        expect(png.readUInt32BE(20)).toBe(56);
        expect(png[25]).toBe(6);
    });

    it("draws the brand square, the white points, and clear corners", () => {
        expect(pixel(png, 28, 50)).toEqual([0x6a, 0x4c, 0xff, 255]);
        // The centre of the largest point: (24, 10.2) in the 32-unit drawing.
        expect(pixel(png, 42, 18)).toEqual([255, 255, 255, 255]);
        expect(pixel(png, 0, 0)[3]).toBe(0);
    });

    it("is named for the inline attachment", () => {
        expect(LOGO_CID).toBe("logo@analyticstrend");
    });
});
