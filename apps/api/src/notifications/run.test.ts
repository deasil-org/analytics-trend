import { describe, expect, it, vi } from "vitest";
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
});
