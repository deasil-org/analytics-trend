import { cleanup } from "@testing-library/react";
import { afterEach, vi } from "vitest";
import "@testing-library/jest-dom/vitest";

// Testing Library only auto-cleans when vitest runs with globals enabled,
// which this package does not. Without this, every render stays in the
// document and the second test in a file finds two of everything.
afterEach(cleanup);

// jsdom has no Web Animations. React Aria's tabs, which the component
// library's CodePanel draws, ask an element for its running animations; none
// are ever running here.
if (typeof Element !== "undefined" && !Element.prototype.getAnimations) {
    Element.prototype.getAnimations = () => [];
}

// Every page is analyticstrend.com's unless its test says otherwise: a loader
// that asks which edition it is in (lib/site.server.ts) is told "hosted"
// without a request. A test of a self-hosted copy mocks another answer, and
// site.test.tsx tests the real one.
vi.mock("./app/lib/site.server.ts", async (importOriginal) => {
    const actual = await importOriginal<typeof import("./app/lib/site.server.ts")>();
    const { HOSTED_SITE } = await import("./app/lib/site.tsx");
    return { ...actual, loadSite: vi.fn(async () => HOSTED_SITE) };
});
