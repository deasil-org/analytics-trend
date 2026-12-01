import { composeStories } from "@storybook/react";
import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import * as preview from "../.storybook/preview.tsx";
import { expectNoAxeViolations } from "./lib/axe.ts";

// Every story is a test: it must render, and it must pass axe. A story that
// breaks is a screen state that broke. This runs the stories in the same jsdom
// project as the rest of the suite rather than through Storybook's Vitest
// addon, which needs a real browser installed.
const modules = import.meta.glob<Record<string, unknown>>("./**/*.stories.tsx", { eager: true });

describe.each(Object.entries(modules))("%s", (_path, module) => {
    const stories = Object.entries(
        composeStories(module as Parameters<typeof composeStories>[0], preview),
    ) as [string, React.ComponentType][];
    it.each(stories)("%s renders and passes axe", async (_name, Story) => {
        const { container } = render(<Story />);
        await expectNoAxeViolations(container);
    });
});

it("finds the stories", () => {
    expect(Object.keys(modules).length).toBeGreaterThanOrEqual(2);
});
