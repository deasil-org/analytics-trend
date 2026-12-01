import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { renderRoute } from "../lib/render.tsx";
import { useLocalePath } from "./react.tsx";

describe("useLocalePath, by where the page's language comes from", () => {
    function Paths() {
        const localePath = useLocalePath();
        return <p>{["/pricing", "/projects/a", "/projects/a/pages"].map(localePath).join(" ")}</p>;
    }

    it("moves only public pages for a signed-in login: the dashboard follows the login, not an address", () => {
        renderRoute(<Paths />, { locale: "fr", source: "login" });
        expect(screen.getByText(/pricing/).textContent).toBe(
            "/fr/pricing /projects/a /projects/a/pages",
        );
    });

    it("moves the demo's screens too when the address carries the language", () => {
        renderRoute(<Paths />, { locale: "fr", source: "url", path: "/fr/projects/a" });
        expect(screen.getByText(/pricing/).textContent).toBe(
            "/fr/pricing /fr/projects/a /fr/projects/a/pages",
        );
    });
});
