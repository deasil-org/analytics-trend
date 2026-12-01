import { render } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router";
import { describe, expect, it, vi } from "vitest";
import { justDoneCookie, takeJustDone, useJustDone } from "./just-done.ts";

// A stand-in for document.cookie: reading gives every cookie, writing sets one.
function jar(initial: Record<string, string>) {
    const cookies = new Map(Object.entries(initial));
    return {
        get cookie() {
            return [...cookies].map(([name, value]) => `${name}=${value}`).join("; ");
        },
        set cookie(line: string) {
            const [pair, ...attributes] = line.split("; ");
            const [name, value] = pair.split("=");
            if (attributes.includes("Max-Age=0")) cookies.delete(name);
            else cookies.set(name, value);
        },
    };
}

describe("justDoneCookie", () => {
    it("lasts a minute, for the whole site, and is secure where asked", () => {
        expect(justDoneCookie("signed_up", false)).toBe(
            "at_just=signed_up; Max-Age=60; Path=/; SameSite=Lax",
        );
        expect(justDoneCookie("project_created:web", true)).toBe(
            "at_just=project_created:web; Max-Age=60; Path=/; SameSite=Lax; Secure",
        );
    });
});

describe("takeJustDone", () => {
    it("reads the flag once and clears it", () => {
        const doc = jar({ session: "s", at_just: "project_created:extension" });
        expect(takeJustDone(doc)).toBe("project_created:extension");
        expect(doc.cookie).toBe("session=s");
        expect(takeJustDone(doc)).toBeNull();
    });

    it("clears and ignores a value it does not know", () => {
        const doc = jar({ at_just: "admin_promoted" });
        expect(takeJustDone(doc)).toBeNull();
        expect(doc.cookie).toBe("");
    });
});

describe("useJustDone", () => {
    function mount(doc: { cookie: string }) {
        const track = vi.fn();
        function Page() {
            useJustDone(track, doc);
            return null;
        }
        const router = createMemoryRouter([{ path: "*", element: <Page /> }], {
            initialEntries: ["/projects"],
        });
        const view = render(<RouterProvider router={router} />);
        return { track, view, router };
    }

    it("sends signed_up once, and not again when the page renders again", () => {
        const doc = jar({ at_just: "signed_up" });
        const { track, view, router } = mount(doc);
        view.rerender(<RouterProvider router={router} />);
        expect(track).toHaveBeenCalledTimes(1);
        expect(track).toHaveBeenCalledWith("signed_up");
    });

    it("sends signed_in after a sign-in", () => {
        const { track } = mount(jar({ at_just: "signed_in" }));
        expect(track.mock.calls).toEqual([["signed_in"]]);
    });

    it("sends project_created with the project's kind", () => {
        const { track } = mount(jar({ at_just: "project_created:web" }));
        expect(track).toHaveBeenCalledWith("project_created", { kind: "web" });
    });

    it("sends project_created for an app", () => {
        const { track } = mount(jar({ at_just: "project_created:app" }));
        expect(track).toHaveBeenCalledWith("project_created", { kind: "app" });
    });

    it("sends nothing without the flag", () => {
        expect(mount(jar({})).track).not.toHaveBeenCalled();
    });
});
