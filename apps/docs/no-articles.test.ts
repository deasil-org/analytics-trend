import { existsSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

// The articles are deasil-org/analytics-trend-web's, built and served there
// at the same /docs/articles/ addresses. A copy here would be a second,
// drifting build answering the same addresses.
const DOCS = import.meta.dirname;

describe("the docs", () => {
    it.each([
        "articles",
        "fr/articles",
        "es/articles",
        "pt/articles",
        "de/articles",
        "public/covers",
    ])("builds no article: %s", (dir) => {
        expect(existsSync(join(DOCS, dir))).toBe(false);
    });
});
