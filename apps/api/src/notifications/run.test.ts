import { describe, expect, it, vi } from "vitest";
import { createPluginHost } from "../plugins/host.ts";
import type { ApiPluginEntry, PluginContext } from "../plugins/types.ts";
import { runReturnEmails } from "./run.ts";

// The hourly run checks usage, then sends due reports and alerts; one failing
// never stops the others.

describe("runReturnEmails", () => {
    it("runs every job, and one failing does not stop the others", async () => {
        const log = { error: vi.fn() };
        const usage = vi.fn(async () => {});
        const lifecycle = vi.fn(async () => {});
        const reports = vi.fn(async () => {
            throw new Error("reports broke");
        });
        const alerts = vi.fn(async () => {});
        const spikes = vi.fn(async () => {});
        const now = new Date("2026-10-07T12:00:00Z");

        await runReturnEmails({
            now,
            sendMail: async () => "sent",
            appUrl: "https://app.test",
            log,
            jobs: { usage, lifecycle, reports, alerts, spikes },
        });

        expect(usage).toHaveBeenCalledWith(expect.objectContaining({ now }));
        expect(lifecycle).toHaveBeenCalledWith(expect.objectContaining({ now }));
        expect(reports).toHaveBeenCalledWith(
            expect.objectContaining({ now, appUrl: "https://app.test" }),
        );
        expect(alerts).toHaveBeenCalledWith(expect.objectContaining({ now }));
        expect(spikes).toHaveBeenCalledWith(expect.objectContaining({ now }));
        expect(log.error).toHaveBeenCalledWith(
            expect.objectContaining({ err: expect.any(Error) }),
            "weekly reports failed",
        );
    });

    it("runs the plug-ins' hour after the core's jobs, one failing stopping neither the others nor the core", async () => {
        const order: string[] = [];
        const core = (name: string) => vi.fn(async () => void order.push(name));
        const jobs = {
            usage: core("usage"),
            lifecycle: core("lifecycle"),
            reports: core("reports"),
            alerts: core("alerts"),
            spikes: core("spikes"),
        };
        const entry = (name: string, fails: boolean): ApiPluginEntry => ({
            name,
            create: () => ({
                hourly: async () => {
                    order.push(name);
                    if (fails) throw new Error("boom");
                },
            }),
        });
        const log = { info: vi.fn(), error: vi.fn() };
        const plugins = createPluginHost(
            [entry("first", true), entry("second", false)],
            (name) => ({ name }) as PluginContext,
            log,
        );
        await plugins.ready();

        await runReturnEmails({
            now: new Date("2026-10-07T12:00:00Z"),
            sendMail: async () => "sent",
            appUrl: "https://app.test",
            log,
            jobs,
            plugins,
        });

        expect(order).toEqual([
            "usage",
            "lifecycle",
            "reports",
            "alerts",
            "spikes",
            "first",
            "second",
        ]);
        expect(log.error).toHaveBeenCalledWith(
            expect.objectContaining({ plugin: "first" }),
            "A plug-in failed",
        );
    });
});
