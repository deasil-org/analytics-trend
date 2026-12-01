import axe from "axe-core";
import { expect } from "vitest";

// Runs the real axe engine against rendered output, inside the test suite
// rather than as a later audit. Verification is part of the build: retrofitting accessibility into a chart-heavy dashboard
// costs far more than designing for it, and an audit at the end finds the same
// problems at the point they are most expensive to fix.
export async function expectNoAxeViolations(container: HTMLElement): Promise<void> {
    const results = await axe.run(container, {
        runOnly: {
            type: "tag",
            values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"],
        },
    });

    // Compared as a list of readable strings rather than a boolean, so a failure
    // names the rule and the element instead of just saying "expected 1 to be 0".
    const summary = results.violations.map(
        (violation) =>
            `${violation.id}: ${violation.help} (${violation.nodes.length} nodes: ${violation.nodes
                .slice(0, 3)
                .map((node) => node.html.slice(0, 160))
                .join(" | ")})`,
    );

    expect(summary).toEqual([]);
}
