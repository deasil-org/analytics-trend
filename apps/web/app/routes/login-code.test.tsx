import { render, screen, waitFor } from "@testing-library/react";
import { userEvent } from "@testing-library/user-event";
import { createMemoryRouter, redirect, RouterProvider } from "react-router";
import { describe, expect, it } from "vitest";
import { expectNoAxeViolations } from "../lib/axe.ts";
import { renderRoute, renderSending, withMessages } from "../lib/render.tsx";
import { json, mockApi } from "../lib/test-fixtures.ts";
import { action, LoginCodeForm } from "./login-code.tsx";

// The code step.

// A code is good once: a second send of it is refused as reused, and when the
// browser keeps only the second answer, a right code reads as wrong. So the
// form sends once while a send is on its way, whatever submits it.
describe("sending a code", () => {
    it("sends once when the code is typed and Enter is pressed", async () => {
        const { sends } = renderSending(
            <LoginCodeForm email="pat@acme.test" error={null} recovery={false} next={null} />,
        );
        const user = userEvent.setup();
        await user.type(screen.getByLabelText("Code"), "123456");
        await user.keyboard("{Enter}");
        await user.click(screen.getByRole("button", { name: "Continue" }));
        expect(sends()).toBe(1);
    });

    it("sends nothing more while the page it signs in to is loading", async () => {
        let sends = 0;
        let loading = false;
        const router = createMemoryRouter(
            [
                {
                    path: "/login/code",
                    element: withMessages(
                        <LoginCodeForm
                            email="pat@acme.test"
                            error={null}
                            recovery={false}
                            next={null}
                        />,
                    ),
                    action: () => {
                        sends += 1;
                        return redirect("/projects");
                    },
                },
                {
                    path: "/projects",
                    element: null,
                    loader: () => {
                        loading = true;
                        return new Promise(() => {});
                    },
                },
            ],
            { initialEntries: ["/login/code"] },
        );
        render(<RouterProvider router={router} />);
        const user = userEvent.setup();
        await user.type(screen.getByLabelText("Code"), "123456");
        await waitFor(() => expect(loading).toBe(true));
        await user.keyboard("{Enter}");
        await user.click(screen.getByRole("button", { name: "Continue" }));
        expect(sends).toBe(1);
    });

    it("sends the next code once the last one is answered", async () => {
        const { sends } = renderSending(
            <LoginCodeForm email="pat@acme.test" error={null} recovery={false} next={null} />,
            {
                answers: { error: "That code is not right." },
            },
        );
        const user = userEvent.setup();
        const field = screen.getByLabelText("Code");
        await user.type(field, "123456");
        await waitFor(() => expect(sends()).toBe(1));
        await user.clear(field);
        await user.type(field, "654321");
        await waitFor(() => expect(sends()).toBe(2));
    });
});

function post(fields: Record<string, string>, url = "http://localhost/login/code") {
    const form = new FormData();
    for (const [name, value] of Object.entries(fields)) form.set(name, value);
    return action({
        request: new Request(url, {
            method: "POST",
            body: form,
            headers: { cookie: "analyticstrend_session=p" },
        }),
    });
}

describe("LoginCodeForm", () => {
    it("names the login for a password manager, without showing it as a field", () => {
        const { container } = renderRoute(
            <LoginCodeForm email="pat@acme.test" error={null} recovery={false} next={null} />,
        );
        const username = container.querySelector<HTMLInputElement>(
            'input[autocomplete="username"]',
        );
        // An email input, hidden: password managers pass over type="hidden".
        expect(username?.value).toBe("pat@acme.test");
        expect(username?.type).toBe("email");
        expect(username?.hidden).toBe(true);
        expect(screen.getByLabelText("Code").getAttribute("autocomplete")).toBe("one-time-code");
    });

    it("offers trust, unticked, and the two ways out", () => {
        renderRoute(
            <LoginCodeForm email="pat@acme.test" error={null} recovery={false} next={null} />,
        );
        const trust = screen.getByRole("checkbox", {
            name: /trust this browser for 30 days/i,
        }) as HTMLInputElement;
        expect(trust.checked).toBe(false);
        expect(
            screen.getByRole("link", { name: /use a recovery code instead/i }).getAttribute("href"),
        ).toBe("?recovery=1");
        expect(
            screen.getByRole("link", { name: /lost your authenticator/i }).getAttribute("href"),
        ).toBe("/login/lost");
    });

    it("swaps in a recovery-code field", () => {
        renderRoute(<LoginCodeForm email="pat@acme.test" error={null} recovery next={null} />);
        expect(screen.getByLabelText("Recovery code").getAttribute("name")).toBe("recoveryCode");
        expect(screen.queryByLabelText("Code")).toBeNull();
    });

    it("has no accessibility violations", async () => {
        const { container } = renderRoute(
            <LoginCodeForm
                email="pat@acme.test"
                error="That code is not right."
                recovery={false}
                next={null}
            />,
        );
        await expectNoAxeViolations(container);
    });
});

describe("the code step's action", () => {
    it("a next holding a tab goes to /projects, from the form or the address", async () => {
        const api = mockApi((method, path) => {
            if (method !== "POST" || path !== "/api/login/code") return undefined;
            return new Response(JSON.stringify({ done: true }), {
                headers: {
                    "content-type": "application/json",
                    "set-cookie": "analyticstrend_session=s; Path=/",
                },
            });
        });
        try {
            const fromForm = (await post({ code: "123456", next: "/\t/evil.example" })) as Response;
            expect(fromForm.headers.get("location")).toBe("/projects");
            const fromAddress = (await post(
                { code: "123456" },
                "http://localhost/login/code?next=%2F%09%2Fevil.example",
            )) as Response;
            expect(fromAddress.headers.get("location")).toBe("/projects");
        } finally {
            api.restore();
        }
    });

    it("a 401 from the API sends the person to /login with 'Sign in again'", async () => {
        const api = mockApi((method, path) =>
            method === "POST" && path === "/api/login/code"
                ? json({ error: "Sign in again" }, 401)
                : undefined,
        );
        try {
            const result = (await post({ code: "123456" })) as Response;
            expect(result.headers.get("location")).toBe("/login?expired=1");
        } finally {
            api.restore();
        }
    });

    it("a wrong code stays on the form with the API's words", async () => {
        const api = mockApi((method, path) =>
            method === "POST" && path === "/api/login/code"
                ? json({ error: "That code is not right. Codes change every 30 seconds." }, 400)
                : undefined,
        );
        try {
            expect(await post({ code: "000000" })).toEqual({
                error: "That code is not right. Codes change every 30 seconds.",
            });
        } finally {
            api.restore();
        }
    });

    it("a finished sign-in forwards both cookies, and sends trust only when ticked", async () => {
        let sent: unknown;
        const api = mockApi((method, path, init) => {
            if (method !== "POST" || path !== "/api/login/code") return undefined;
            sent = JSON.parse(String(init?.body));
            const headers = new Headers({ "content-type": "application/json" });
            headers.append("set-cookie", "analyticstrend_session=s; Path=/; HttpOnly");
            headers.append("set-cookie", "analyticstrend_trusted=t; Path=/; HttpOnly");
            return new Response(JSON.stringify({ done: true }), { headers });
        });
        try {
            const result = (await post(
                { code: "123456", trust: "on" },
                "http://localhost/login/code?next=%2Fprojects%2Fp1",
            )) as Response;
            expect(sent).toEqual({ code: "123456", trust: true });
            expect(result.headers.get("location")).toBe("/projects/p1");
            const cookies = result.headers.getSetCookie().join("\n");
            expect(cookies).toContain("analyticstrend_session=s");
            expect(cookies).toContain("analyticstrend_trusted=t");
        } finally {
            api.restore();
        }
    });
});
