import { describe, expect, it } from "vitest";
import { currencyForZone, currencyParam } from "./currency.ts";

// C$ in Canada, € in the EU, US$ elsewhere, from the
// browser's own time zone: no IP address is used.

describe("currencyForZone", () => {
    it("gives C$ for Canadian zones", () => {
        for (const zone of [
            "America/Toronto",
            "America/Vancouver",
            "America/St_Johns",
            "America/Regina",
            "America/Whitehorse",
        ]) {
            expect(currencyForZone(zone)).toBe("cad");
        }
    });

    it("gives € for the zones of EU member states, the outermost regions included", () => {
        for (const zone of [
            "Europe/Paris",
            "Europe/Berlin",
            "Europe/Dublin",
            "Atlantic/Canary",
            "Atlantic/Azores",
            "Asia/Nicosia",
            "Indian/Reunion",
        ]) {
            expect(currencyForZone(zone)).toBe("eur");
        }
    });

    it("gives US$ everywhere else, Europe outside the EU included", () => {
        for (const zone of [
            "Europe/London",
            "Europe/Zurich",
            "Europe/Oslo",
            "America/New_York",
            "Asia/Tokyo",
            "UTC",
            undefined,
            "",
        ]) {
            expect(currencyForZone(zone)).toBe("usd");
        }
    });
});

describe("currencyParam", () => {
    it("reads ?currency=cad|eur|usd and nothing else", () => {
        expect(currencyParam("?currency=cad")).toBe("cad");
        expect(currencyParam("?currency=EUR")).toBe("eur");
        expect(currencyParam("?currency=gbp")).toBeNull();
        expect(currencyParam("")).toBeNull();
    });
});
