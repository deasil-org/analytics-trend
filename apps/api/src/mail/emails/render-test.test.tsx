import { Html, Text } from "@react-email/components";
import { describe, expect, it } from "vitest";
import { axeViolations, renderEmail } from "./render-test.ts";

describe("renderEmail", () => {
    it("renders a template to HTML and a document to query", async () => {
        const { html, document } = await renderEmail(
            <Html lang="en">
                <Text>{"Hello <there>"}</Text>
            </Html>,
        );
        expect(html).toContain("Hello &lt;there&gt;");
        expect(document.documentElement.getAttribute("lang")).toBe("en");
    });

    it("reports axe violations by rule", async () => {
        expect(
            await axeViolations(`<!doctype html><html><body><img src="cid:x"></body></html>`),
        ).toContain("html-has-lang");
    });
});
