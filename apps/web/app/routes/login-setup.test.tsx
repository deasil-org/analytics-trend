import { fireEvent, render, screen } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router";
import { describe, expect, it, vi } from "vitest";
import { expectNoAxeViolations } from "../lib/axe.ts";
import { renderRoute, renderSending, withMessages } from "../lib/render.tsx";
import { userEvent } from "@testing-library/user-event";
import { json, mockApi } from "../lib/test-fixtures.ts";
import LoginSetup, {
    action,
    continueTarget,
    loader,
    RecoveryCodesView,
    SetupForm,
    shouldRevalidate,
} from "./login-setup.tsx";

// Setting it up.

const SETUP = {
    key: "JBSW Y3DP EHPK 3PXP",
    uri: "otpauth://totp/AnalyticsTrend:pat",
    qrSvg: '<svg data-qr="1"></svg>',
};
const CODES = [
    "7k2m-9qpd",
    "x4hn-2wte",
    "r8cv-6jla",
    "b3fs-0nuy",
    "m5ze-1kgr",
    "q9tw-4hdm",
    "c2pa-8vxe",
    "h6ly-3rbn",
    "w1dk-7fus",
    "e0gj-5mtc",
];

describe("SetupForm", () => {
    // The code is good once: a second send would be refused as reused.
    it("sends once when the code is typed, Enter is pressed and the button clicked", async () => {
        const { sends } = renderSending(<SetupForm setup={SETUP} error={null} />);
        const user = userEvent.setup();
        await user.type(screen.getByLabelText("Code"), "123456");
        await user.keyboard("{Enter}");
        await user.click(screen.getByRole("button", { name: "Turn on two-factor sign-in" }));
        expect(sends()).toBe(1);
    });

    it("shows the key in groups of four and the QR code", () => {
        renderRoute(<SetupForm setup={SETUP} error={null} />);
        expect(screen.getByText("JBSW Y3DP EHPK 3PXP")).toBeTruthy();
        expect(
            screen.getByRole("img", { name: "QR code for your authenticator app" }),
        ).toBeTruthy();
        expect(screen.getByLabelText("Code").getAttribute("autocomplete")).toBe("one-time-code");
        expect(screen.getByRole("button", { name: "Turn on two-factor sign-in" })).toBeTruthy();
    });

    // An <img>, not inline SVG: password managers that scan the page for a QR
    // code read images, and found nothing to read in inline SVG.
    it("draws the QR code as an image a password manager can read", () => {
        renderRoute(<SetupForm setup={SETUP} error={null} />);
        const qr = screen.getByRole("img", { name: "QR code for your authenticator app" });
        expect(qr.tagName).toBe("IMG");
        expect(qr.getAttribute("src")).toBe(
            `data:image/svg+xml;charset=utf-8,${encodeURIComponent(SETUP.qrSvg)}`,
        );
    });

    it("copies the key without its spaces, and says it did", async () => {
        const user = userEvent.setup();
        const writeText = vi.spyOn(navigator.clipboard, "writeText").mockResolvedValue(undefined);
        renderRoute(<SetupForm setup={SETUP} error={null} />);
        await user.click(screen.getByRole("button", { name: "Copy key" }));
        expect(writeText).toHaveBeenCalledWith("JBSWY3DPEHPK3PXP");
        expect(screen.getByRole("button", { name: "Copied" })).toBeTruthy();
        writeText.mockRestore();
    });

    it("has no accessibility violations", async () => {
        const { container } = renderRoute(<SetupForm setup={SETUP} error={null} />);
        await expectNoAxeViolations(container);
    });
});

describe("RecoveryCodesView", () => {
    it("lists the ten codes, once", () => {
        renderRoute(<RecoveryCodesView codes={CODES} next="/projects" />);
        const list = screen.getByRole("list", { name: "Recovery codes" });
        expect([...list.querySelectorAll("li")].map((item) => item.textContent)).toEqual(CODES);
    });

    // #26 removed the copy helper this button called, so a click threw.
    it("copies the ten codes, one a line", async () => {
        const user = userEvent.setup();
        const writeText = vi.spyOn(navigator.clipboard, "writeText").mockResolvedValue(undefined);
        renderRoute(<RecoveryCodesView codes={CODES} next="/projects" />);
        await user.click(screen.getByRole("button", { name: "Copy" }));
        expect(writeText).toHaveBeenCalledWith(CODES.join("\n"));
        writeText.mockRestore();
    });

    it("recovery codes cannot be left without ticking the box", () => {
        renderRoute(<RecoveryCodesView codes={CODES} next="/projects/p1" />);
        const box = screen.getByRole("checkbox", {
            name: /saved them somewhere safe/i,
        }) as HTMLInputElement;
        expect(box.required).toBe(true);
        const form = box.closest("form")!;
        expect(form.getAttribute("action")).toBe("/projects/p1");
        expect(form.getAttribute("method")?.toLowerCase()).toBe("get");
    });

    // A GET form replaces its action's query with its own fields, so an
    // app's request waiting at /oauth/authorize has to travel as fields.
    it("goes on to the app's request with every parameter kept exactly", () => {
        const next =
            "/oauth/authorize?response_type=code&client_id=https%3A%2F%2Fapp.example%2Fc.json&redirect_uri=https%3A%2F%2Fapp.example%2Fcb%3Fx%3D1%26y%3D2&state=s";
        renderRoute(<RecoveryCodesView codes={CODES} next={next} />);
        const form = screen
            .getByRole("checkbox", { name: /saved them somewhere safe/i })
            .closest("form")!;
        const target = new URL(form.getAttribute("action")!, "http://localhost");
        target.search = "";
        for (const [name, value] of new FormData(form))
            target.searchParams.append(name, String(value));
        const expected = new URL(next, "http://localhost");
        expect(target.pathname).toBe("/oauth/authorize");
        expect([...target.searchParams]).toEqual([...expected.searchParams]);
        expect(target.searchParams.get("redirect_uri")).toBe("https://app.example/cb?x=1&y=2");
    });

    // safeNext lets these through, and each reads, once its dots are resolved,
    // as //evil.example: a form action that starts so is another site. The
    // Continue button must stay on this one.
    it.each([
        "/.//evil.example",
        "/x/..//evil.example/p",
        "/%2e//evil.example",
        "/x/..\\evil.example",
    ])("stays on the site for a next of %s", (next) => {
        renderRoute(<RecoveryCodesView codes={CODES} next={next} />);
        const form = screen
            .getByRole("checkbox", { name: /saved them somewhere safe/i })
            .closest("form")!;
        const target = new URL(
            form.getAttribute("action")!,
            "https://analyticstrend.com/login/setup",
        );
        expect(target.origin).toBe("https://analyticstrend.com");
        expect(target.pathname.startsWith("//")).toBe(false);
    });

    // Anything URL cannot parse goes to /projects: the render comes after the
    // factor is saved, so it must never throw.
    it("goes to /projects for a next URL cannot parse", () => {
        expect(continueTarget("/%09/[")).toEqual({ action: "/projects", fields: [] });
        // The same as it arrives, decoded from ?next=, and a malformed escape.
        expect(continueTarget("/\t/[")).toEqual({ action: "/projects", fields: [] });
        expect(continueTarget("/%E0%A4%A")).toEqual({ action: "/projects", fields: [] });
        expect(continueTarget("/x?a=1")).toEqual({ action: "/x", fields: [["a", "1"]] });
    });

    it("has no accessibility violations", async () => {
        const { container } = renderRoute(<RecoveryCodesView codes={CODES} next="/projects" />);
        await expectNoAxeViolations(container);
    });
});

describe("the setup loader", () => {
    it("keeps the secret's cookie, so a reload shows the same QR code", async () => {
        const api = mockApi((method, path) => {
            if (method !== "GET" || path !== "/api/login/setup") return undefined;
            const response = json(SETUP);
            response.headers.append(
                "set-cookie",
                "analyticstrend_session=with-secret; Path=/; HttpOnly",
            );
            return response;
        });
        try {
            const result = (await loader({
                request: new Request("http://localhost/login/setup"),
            })) as { data: unknown; init: ResponseInit | null };
            expect(result.data).toMatchObject({ setup: SETUP });
            expect(new Headers(result.init?.headers).getSetCookie().join()).toContain(
                "analyticstrend_session=with-secret",
            );
        } finally {
            api.restore();
        }
    });

    it("shows the recovery codes once setup succeeds, though the setup itself is now gone", async () => {
        // Turning it on ends the pending sign-in, so asking for the setup again
        // is refused as a 401, as the real API does.
        let done = false;
        const api = mockApi((method, path) => {
            if (path !== "/api/login/setup") return undefined;
            if (method === "POST") {
                done = true;
                return json({ recoveryCodes: CODES });
            }
            return done ? json({ error: "Sign in again" }, 401) : json(SETUP);
        });
        try {
            const router = createMemoryRouter(
                [
                    {
                        path: "/login/setup",
                        loader,
                        action,
                        shouldRevalidate,
                        element: withMessages(<LoginSetup />),
                    },
                    { path: "/login", element: <p>Signed out</p> },
                ],
                { initialEntries: ["/login/setup"] },
            );
            render(<RouterProvider router={router} />);
            fireEvent.change(await screen.findByLabelText("Code"), { target: { value: "123456" } });
            fireEvent.click(screen.getByRole("button", { name: "Turn on two-factor sign-in" }));
            const list = await screen.findByRole("list", { name: "Recovery codes" });
            expect(list.querySelectorAll("li")).toHaveLength(10);
            expect(router.state.location.pathname).toBe("/login/setup");
        } finally {
            api.restore();
        }
    });

    it("a pending sign-in that ran out sends the person to /login", async () => {
        const api = mockApi((method, path) =>
            path === "/api/login/setup" ? json({ error: "Sign in again" }, 401) : undefined,
        );
        try {
            await expect(
                loader({ request: new Request("http://localhost/login/setup") }),
            ).rejects.toMatchObject({ status: 302 });
        } finally {
            api.restore();
        }
    });
});
