import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { loadDatasets } from "./datasets.ts";

function emptyDir(label: string): string {
    return mkdtempSync(join(tmpdir(), `at-${label}-`));
}

describe("loadDatasets", () => {
    it("reads a spam blocklist and a source mapping", () => {
        const dir = emptyDir("datasets");
        writeFileSync(join(dir, "referrer-spam.json"), JSON.stringify(["spam.example"]));
        writeFileSync(
            join(dir, "referrer-sources.json"),
            JSON.stringify({ "www.google.com": { name: "Google", channel: "Organic Search" } }),
        );

        const datasets = loadDatasets(dir);

        expect(datasets.spam.has("spam.example")).toBe(true);
        expect(datasets.sources.get("www.google.com")).toEqual({
            name: "Google",
            channel: "Organic Search",
        });
    });

    it("degrades to empty datasets when the files are absent", () => {
        // A fresh checkout has no data directory. The collector must still accept
        // events and simply report raw hostnames, exactly as geo.ts degrades to no
        // country rather than refusing the request. Refusing events over a
        // presentation dataset would trade the whole product for one column.
        const datasets = loadDatasets(emptyDir("datasets-missing"));

        expect(datasets.spam.size).toBe(0);
        expect(datasets.sources.size).toBe(0);
    });

    it("degrades to empty datasets when a file is corrupt", () => {
        // A half-written file from an interrupted fetch. Same reasoning: the
        // collector keeps working.
        const dir = emptyDir("datasets-corrupt");
        writeFileSync(join(dir, "referrer-spam.json"), "{not json");

        expect(loadDatasets(dir).spam.size).toBe(0);
    });

    it("ignores a spam list that is not an array", () => {
        // Defensive about shape as well as syntax: an upstream that changes its
        // format should degrade, not throw out of the collector's startup.
        const dir = emptyDir("datasets-shape");
        writeFileSync(join(dir, "referrer-spam.json"), JSON.stringify({ hosts: ["spam.example"] }));

        expect(loadDatasets(dir).spam.size).toBe(0);
    });
});
