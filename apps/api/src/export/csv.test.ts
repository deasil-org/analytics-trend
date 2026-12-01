import { describe, expect, it } from "vitest";
import { BOM, csvCell, csvLine, fileSlug } from "./csv.ts";

// The API's copy of the web app's CSV writer, for the
// raw events: the same cases, so the two never drift apart.

describe("csvCell", () => {
    it("writes plain text and numbers as they are, and nothing for null", () => {
        expect(csvCell("signup")).toBe("signup");
        expect(csvCell(7)).toBe("7");
        expect(csvCell(null)).toBe("");
    });

    it("quotes a comma, a quote or a line break, doubling quotes", () => {
        expect(csvCell("a,b")).toBe('"a,b"');
        expect(csvCell('{"a":"b"}')).toBe('"{""a"":""b""}"');
        expect(csvCell("one\ntwo")).toBe('"one\ntwo"');
    });

    it("defuses text a spreadsheet would run as a formula, but not a number", () => {
        for (const text of ["=SUM(A1)", "+1", "-1", "@cmd", "\tx", "\rx"]) {
            expect(csvCell(text).replace(/^"/, "")).toMatch(/^'/);
        }
        expect(csvCell(-1)).toBe("-1");
    });

    it("joins a line, and has the byte-order mark", () => {
        expect(csvLine(["a", 1, null])).toBe("a,1,");
        expect(BOM).toBe("﻿");
    });
});

describe("fileSlug", () => {
    it("makes a name safe for a file", () => {
        expect(fileSlug("Recipe Box!")).toBe("recipe-box");
        expect(fileSlug("!!!")).toBe("project");
    });
});
