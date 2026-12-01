import { describe, expect, it } from "vitest";
import { bandLabel, bandOf, bandsFor, niceCeil } from "./bands.ts";

describe("niceCeil", () => {
    it("rounds up to a readable number, whole numbers only", () => {
        expect([0.4, 1, 3, 7, 37, 50, 201, 586, 2001].map(niceCeil)).toEqual([
            1, 1, 3, 8, 40, 50, 250, 600, 2500,
        ]);
    });
});

describe("bandsFor", () => {
    it("makes five increasing bands from many values, the last open, holding every value once", () => {
        const values = Array.from({ length: 30 }, (_, i) => (i + 1) ** 2);
        const bands = bandsFor(values);
        expect(bands).toHaveLength(5);
        expect(bands.map((band) => band.index)).toEqual([1, 2, 3, 4, 5]);
        expect(bands[4]!.to).toBeNull();
        for (let i = 1; i < bands.length; i++) expect(bands[i]!.from).toBe(bands[i - 1]!.to! + 1);
        for (const value of values) {
            expect(
                bands.filter(
                    (band) => value >= band.from && (band.to === null || value <= band.to),
                ),
            ).toHaveLength(1);
            expect(bandOf(bands, value)).not.toBeNull();
        }
    });

    it("gives a few values a band each, spread across the shades", () => {
        const bands = bandsFor([5, 40, 300]);
        expect(bands.map((band) => band.index)).toEqual([1, 3, 5]);
        expect([5, 40, 300].map((value) => bandOf(bands, value)?.index)).toEqual([1, 3, 5]);
    });

    it("does not let a tie make an empty band", () => {
        const bands = bandsFor([10, 10, 10, 10, 500]);
        expect(bands.map((band) => band.index)).toEqual([1, 5]);
        expect(bandOf(bands, 10)?.index).toBe(1);
        expect(bandOf(bands, 500)?.index).toBe(5);
    });

    it("gives one value one band, named by that value", () => {
        const bands = bandsFor([7, 7]);
        expect(bands).toEqual([{ from: 7, to: 7, index: 3 }]);
        expect(bandLabel(bands[0]!, "en")).toBe("7");
    });

    it("has no bands without visitors", () => {
        expect(bandsFor([])).toEqual([]);
        expect(bandsFor([0, 0])).toEqual([]);
    });
});

describe("bandOf and bandLabel", () => {
    it("leaves no visitors outside every band", () => {
        expect(bandOf(bandsFor([5, 40, 300]), 0)).toBeNull();
    });

    it("names a band by its range, the last as open", () => {
        expect(bandLabel({ from: 1, to: 50, index: 1 }, "en")).toBe("1–50");
        expect(bandLabel({ from: 2001, to: null, index: 5 }, "en")).toBe("2,001+");
    });
});

describe("bandsFor and sparse counts", () => {
    it("never makes a band no count falls in", () => {
        const values = [1, 2, 3, 4, 5, 40, 45, 45, 100, 200];
        const bands = bandsFor(values);
        for (const band of bands) {
            expect(
                values.some((value) => bandOf(bands, value) === band),
                bandLabel(band, "en"),
            ).toBe(true);
        }
    });
});
