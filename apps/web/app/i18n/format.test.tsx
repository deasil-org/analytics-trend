import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { format, formatRich } from "./format.ts";

describe("format", () => {
    it("fills in placeholders", () => {
        expect(format("en", "Hello, {name}.", { name: "Ana" })).toBe("Hello, Ana.");
    });

    // French counts zero as singular and English does not, which is why the
    // form is chosen by Intl.PluralRules and never by count === 1.
    it("chooses the plural form the language uses", () => {
        const fr = { one: "{count} visiteur", other: "{count} visiteurs" };
        expect(format("fr", fr, { count: 0 })).toBe("0 visiteur");
        expect(format("fr", fr, { count: 2 })).toBe("2 visiteurs");
        const en = { one: "{count} visitor", other: "{count} visitors" };
        expect(format("en", en, { count: 0 })).toBe("0 visitors");
        expect(format("en", en, { count: 1 })).toBe("1 visitor");
    });

    it("writes numbers as the language writes them", () => {
        expect(format("fr", "{count} vues", { count: 1000 })).toBe("1 000 vues");
        expect(format("de", "{count} Aufrufe", { count: 1000 })).toBe("1.000 Aufrufe");
        expect(format("en", "{count} views", { count: 1000 })).toBe("1,000 views");
    });

    it("fails, naming it, when a placeholder has no value", () => {
        expect(() => format("en", "Hello, {name}.")).toThrow(/name/);
    });

    it("fails when a plural is given no count", () => {
        expect(() => format("en", { one: "a", other: "b" })).toThrow(/count/);
    });
});

describe("formatRich", () => {
    it("builds the tagged part with the tag's element and keeps the text around it", () => {
        const nodes = formatRich(
            "en",
            "Open the <demo>live demo</demo>, made-up data.",
            {},
            {
                demo: (chunks) => <a href="/demo">{chunks}</a>,
            },
        );
        render(<p>{nodes}</p>);
        expect(screen.getByRole("link", { name: "live demo" })).toHaveAttribute("href", "/demo");
        expect(screen.getByText(/Open the/).textContent).toBe("Open the live demo, made-up data.");
    });

    it("fills placeholders inside and outside the tags", () => {
        const nodes = formatRich(
            "en",
            "{count} events from <b>{origin}</b>",
            { count: 1200, origin: "a.com" },
            {
                b: (chunks) => <strong>{chunks}</strong>,
            },
        );
        render(<p>{nodes}</p>);
        expect(screen.getByText("a.com").tagName).toBe("STRONG");
        expect(screen.getByText(/events from/).textContent).toBe("1,200 events from a.com");
    });

    it("fails, naming it, when a tag has no element", () => {
        expect(() => formatRich("en", "<x>y</x>", {}, {})).toThrow(/x/);
    });
});
