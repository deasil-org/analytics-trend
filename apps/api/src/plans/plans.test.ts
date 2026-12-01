import { describe, expect, it } from "vitest";
import {
    CURRENCIES,
    PAID_PLANS,
    eventsOf,
    currencySymbol,
    formatPrice,
    isPlanId,
    pauseAt,
    planFitting,
    planName,
    priceOf,
} from "./plans.ts";

// The plans as they are sold. The pricing page
// and the docs read these same values, so a change here is a change everywhere.

describe("the plans", () => {
    it("are the four paid plans with their events and prices", () => {
        expect(
            PAID_PLANS.map((plan) => [
                plan.id,
                plan.events,
                plan.prices.usd,
                plan.prices.cad,
                plan.prices.eur,
            ]),
        ).toEqual([
            ["starter", 100_000, 9, 12, 9],
            ["growth", 500_000, 19, 26, 19],
            ["pro", 2_000_000, 39, 54, 39],
            ["scale", 5_000_000, 79, 109, 79],
        ]);
    });

    it("price in whole units in every currency", () => {
        for (const plan of PAID_PLANS)
            for (const currency of CURRENCIES)
                expect(Number.isInteger(plan.prices[currency])).toBe(true);
    });

    it("pause each paid plan at 120% of its events, and a trial where Scale pauses", () => {
        expect(pauseAt("starter")).toBe(120_000);
        expect(pauseAt("growth")).toBe(600_000);
        expect(pauseAt("pro")).toBe(2_400_000);
        expect(pauseAt("scale")).toBe(6_000_000);
        expect(pauseAt("trial")).toBe(6_000_000);
    });

    it("give a trial no limit", () => {
        expect(eventsOf("trial")).toBeNull();
        expect(eventsOf("growth")).toBe(500_000);
        expect(planName("trial")).toBe("Free trial");
        expect(planName("pro")).toBe("Pro");
    });

    it("know their own ids and nothing else", () => {
        for (const id of ["trial", "starter", "growth", "pro", "scale"])
            expect(isPlanId(id)).toBe(true);
        for (const value of ["gold", "", null, 3, "Starter"]) expect(isPlanId(value)).toBe(false);
    });
});

describe("planFitting", () => {
    it("is the smallest plan whose events cover the usage, at each edge", () => {
        expect(planFitting(0)).toBe("starter");
        expect(planFitting(100_000)).toBe("starter");
        expect(planFitting(100_001)).toBe("growth");
        expect(planFitting(500_000)).toBe("growth");
        expect(planFitting(2_000_001)).toBe("scale");
        expect(planFitting(5_000_000)).toBe("scale");
    });

    it("is null past Scale", () => {
        expect(planFitting(5_000_001)).toBeNull();
    });
});

describe("formatPrice", () => {
    const spaced = (text: string) => text.replace(/\s/gu, " ");

    it("writes each currency as English writes it, through Intl, with no cents on a whole amount", () => {
        expect(formatPrice(9, "usd")).toBe("$9");
        expect(formatPrice(12, "cad")).toBe("CA$12");
        expect(formatPrice(9, "eur")).toBe("€9");
        expect(formatPrice(1090, "cad")).toBe("CA$1,090");
    });

    it("writes money as the reader's language does", () => {
        expect(spaced(formatPrice(1090, "cad", "fr"))).toBe("1 090 $CA");
        expect(spaced(formatPrice(9, "eur", "de"))).toBe("9 €");
        expect(spaced(formatPrice(90, "usd", "pt"))).toBe("US$ 90");
    });
});

describe("currencySymbol", () => {
    it("is the sign the language writes beside a price", () => {
        expect(["usd", "cad", "eur"].map((currency) => currencySymbol(currency as "usd"))).toEqual([
            "$",
            "CA$",
            "€",
        ]);
        expect(currencySymbol("usd", "fr")).toBe("$US");
    });
});

// A year costs ten months, in every currency.
describe("priceOf", () => {
    it("gives the monthly price, and ten months for a year", () => {
        expect(priceOf("starter", "year", "usd")).toBe(90);
        expect(priceOf("scale", "year", "cad")).toBe(1090);
        expect(priceOf("growth", "year", "eur")).toBe(190);
        expect(priceOf("pro", "month", "cad")).toBe(54);
    });

    it("makes every yearly price ten times the monthly one", () => {
        for (const plan of PAID_PLANS) {
            for (const currency of CURRENCIES)
                expect(priceOf(plan.id, "year", currency)).toBe(plan.prices[currency] * 10);
        }
    });
});
