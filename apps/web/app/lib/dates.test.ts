import { describe, expect, it } from "vitest";
import { formatDate, formatDateTime, formatDay } from "./dates.ts";

const MOMENT = "2026-07-01T03:30:00.000Z";

describe("dates", () => {
    it("shows a moment in the account's zone, naming the zone", () => {
        expect(formatDateTime(MOMENT, "UTC", "en")).toBe("Jul 1, 2026, 3:30 AM UTC");
        expect(formatDateTime(MOMENT, "America/Toronto", "en")).toBe("Jun 30, 2026, 11:30 PM EDT");
        expect(formatDateTime("2026-01-15T17:00:00.000Z", "America/Toronto", "en")).toBe(
            "Jan 15, 2026, 12:00 PM EST",
        );
        expect(formatDateTime(MOMENT, "Asia/Kolkata", "en")).toBe("Jul 1, 2026, 9:00 AM GMT+5:30");
    });

    it("dates a moment by the account's calendar", () => {
        expect(formatDate(MOMENT, "UTC", "en")).toBe("July 1, 2026");
        expect(formatDate(MOMENT, "America/Toronto", "en")).toBe("June 30, 2026");
    });

    it("never moves a day that is already a day", () => {
        expect(formatDay("2026-10-02", "en")).toBe("October 2, 2026");
    });

    it("falls back to UTC for a zone Intl does not know", () => {
        expect(formatDateTime(MOMENT, "Mars/Olympus", "en")).toBe("Jul 1, 2026, 3:30 AM UTC");
    });
});
