import { describe, expect, it, vi } from "vitest";
import { createPausedProjects } from "./paused.ts";

describe("createPausedProjects", () => {
    it("loads this month's paused projects once a minute", async () => {
        let now = new Date("2026-10-15T12:00:00Z");
        const load = vi.fn(async () => ["p1"]);
        const paused = createPausedProjects({ now: () => now, load });
        expect(await paused.has("p1")).toBe(true);
        expect(await paused.has("p2")).toBe(false);
        expect(load).toHaveBeenCalledTimes(1);
        expect(load).toHaveBeenCalledWith(new Date("2026-10-01T00:00:00Z"));
        now = new Date("2026-10-15T12:01:00Z");
        await paused.has("p1");
        expect(load).toHaveBeenCalledTimes(2);
    });

    it("asks for the new month once it has turned, so last month's pause ends", async () => {
        let now = new Date("2026-10-31T23:59:30Z");
        const load = vi.fn(async (month: Date) => (month.getUTCMonth() === 9 ? ["p1"] : []));
        const paused = createPausedProjects({ now: () => now, load });
        expect(await paused.has("p1")).toBe(true);
        now = new Date("2026-11-01T00:00:30Z");
        expect(await paused.has("p1")).toBe(false);
    });

    it("keeps the last list when loading fails, and never throws", async () => {
        let now = new Date("2026-10-15T12:00:00Z");
        let fail = false;
        const onError = vi.fn();
        const paused = createPausedProjects({
            now: () => now,
            onError,
            load: async () => {
                if (fail) throw new Error("database down");
                return ["p1"];
            },
        });
        expect(await paused.has("p1")).toBe(true);
        fail = true;
        now = new Date("2026-10-15T12:02:00Z");
        expect(await paused.has("p1")).toBe(true);
        expect(onError).toHaveBeenCalledOnce();
    });
});
