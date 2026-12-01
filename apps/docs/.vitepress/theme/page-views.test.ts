import { describe, expect, it, vi } from "vitest";
import { countPageViews } from "./page-views.ts";

describe("countPageViews", () => {
    it("counts each page by its path, without the hash or query", async () => {
        const router: { onAfterRouteChange?: (to: string) => unknown } = {};
        const track = vi.fn();

        countPageViews(router, track);
        await router.onAfterRouteChange?.("/docs/guide/naming?x=1#events");

        expect(track).toHaveBeenCalledWith("/docs/guide/naming");
    });

    it("keeps a hook that was already installed", async () => {
        const earlier = vi.fn();
        const router: { onAfterRouteChange?: (to: string) => unknown } = {
            onAfterRouteChange: earlier,
        };

        countPageViews(router, vi.fn());
        await router.onAfterRouteChange?.("/docs/");

        expect(earlier).toHaveBeenCalledWith("/docs/");
    });
});
