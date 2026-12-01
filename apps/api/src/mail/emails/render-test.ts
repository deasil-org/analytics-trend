import { render } from "@react-email/render";
import axe from "axe-core";
import { JSDOM } from "jsdom";
import type { ReactElement } from "react";

// Renders a template the way the sender does, and gives back the markup and a
// document to query it with. Test-only: excluded from the build.
export async function renderEmail(
    element: ReactElement,
): Promise<{ html: string; document: Document }> {
    const html = await render(element);
    return { html, document: new JSDOM(html).window.document };
}

// The real axe engine, run inside a JSDOM window, as the web app's tests run
// it on pages. Returns the failing rules' ids, so a failure names them.
export async function axeViolations(html: string): Promise<string[]> {
    const dom = new JSDOM(html, { runScripts: "outside-only" });
    dom.window.eval(axe.source);
    const runner = (dom.window as unknown as { axe: typeof axe }).axe;
    const results = await runner.run(dom.window.document, {
        runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"] },
    });
    return results.violations.map((violation) => violation.id);
}
