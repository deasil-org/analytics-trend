import { screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { expectNoAxeViolations } from "../lib/axe.ts";
import { renderRoute } from "../lib/render.tsx";
import { mockApi } from "../lib/test-fixtures.ts";
import { action as loginAction, LoginForm } from "./login.tsx";
import { action as logoutAction } from "./logout.tsx";
import { action as signupAction, SignupForm } from "./signup.tsx";

// The forms are exported separately from their routes so they can be rendered
// without the full route module. The actions are covered by the API's own
// tests; what needs asserting here is the markup a person actually meets.
const renderInForm = renderRoute;

describe("SignupForm", () => {
    it("has a hidden field for the browser's time zone", () => {
        const { container } = renderInForm(<SignupForm error={null} inviteRequired />);
        expect(container.querySelector('input[type="hidden"][name="timeZone"]')).not.toBeNull();
    });

    it("labels every field", () => {
        renderInForm(<SignupForm error={null} inviteRequired />);

        // Placeholder-only fields vanish the moment someone types and are
        // invisible to a screen reader. Every input gets a real label.
        expect(screen.getByLabelText(/invite code/i)).toBeTruthy();
        expect(screen.getByLabelText(/account name/i)).toBeTruthy();
        expect(screen.getByLabelText(/^email$/i)).toBeTruthy();
        expect(screen.getByLabelText(/^password$/i)).toBeTruthy();
    });

    it("announces the password requirement before submission, not after", () => {
        renderInForm(<SignupForm error={null} inviteRequired />);

        const password = screen.getByLabelText(/^password$/i);
        const describedBy = password.getAttribute("aria-describedby");
        expect(describedBy).toBeTruthy();
        expect(document.getElementById(describedBy!)?.textContent).toMatch(
            /at least 12 characters/i,
        );
    });

    it("shows the invite code in monospace, where a mistyped one is visible", () => {
        renderInForm(<SignupForm error={null} inviteRequired />);

        // The field carries the class that sets its input in monospace (site-pages.css).
        expect(screen.getByLabelText(/invite code/i).closest(".invite-code")).not.toBeNull();
    });

    it("associates an error with the form so it is announced", () => {
        renderInForm(<SignupForm error="That invite code is not valid" inviteRequired />);

        expect(screen.getByRole("alert").textContent).toMatch(/invite code is not valid/i);
    });

    it("shows no alert when there is nothing wrong", () => {
        renderInForm(<SignupForm error={null} inviteRequired />);

        expect(screen.queryByRole("alert")).toBeNull();
    });

    it("has no accessibility violations", async () => {
        const { container } = renderInForm(<SignupForm error={null} inviteRequired />);

        await expectNoAxeViolations(container);
    });
});

describe("SignupForm with signup open", () => {
    it("asks for an invite code only when one is required", () => {
        const { unmount } = renderInForm(<SignupForm error={null} inviteRequired={false} />);
        expect(screen.queryByLabelText(/invite code/i)).toBeNull();
        unmount();

        renderInForm(<SignupForm error={null} inviteRequired />);
        expect(screen.getByLabelText(/invite code/i)).toBeTruthy();
    });

    it("hides the field meant for bots from people, keyboards and screen readers", async () => {
        const { container } = renderInForm(<SignupForm error={null} inviteRequired={false} />);
        const trap = container.querySelector<HTMLInputElement>("input[name=leave_blank]")!;

        expect(trap.tabIndex).toBe(-1);
        expect(trap.autocomplete).toBe("off");
        expect(trap.closest("[aria-hidden='true']")).not.toBeNull();
        await expectNoAxeViolations(container);
    });
});

describe("the signup action", () => {
    const before = process.env.TRUST_PROXY_HOPS;
    beforeEach(() => {
        process.env.TRUST_PROXY_HOPS = "1";
    });
    afterEach(() => {
        if (before === undefined) delete process.env.TRUST_PROXY_HOPS;
        else process.env.TRUST_PROXY_HOPS = before;
    });

    function post(fields: Record<string, string>, address: string) {
        const form = new FormData();
        for (const [key, value] of Object.entries({
            accountName: "Acme",
            email: "a@b.test",
            password: "a-long-enough-password",
            ...fields,
        })) {
            form.set(key, value);
        }
        return new Request("http://localhost/signup", {
            method: "POST",
            body: form,
            headers: { "x-forwarded-for": address },
        });
    }

    it("carries the browser's time zone to the API", async () => {
        let body: Record<string, unknown> = {};
        const api = mockApi((_method, _path, init) => {
            body = JSON.parse(String(init?.body));
            return new Response("{}", { status: 201 });
        });
        await signupAction({ request: post({ timeZone: "America/Toronto" }, "192.0.2.60") });
        api.restore();
        expect(body.timeZone).toBe("America/Toronto");
    });

    // Consent to product news only when the box is ticked.
    it("sends consent to product news only when the box is ticked", async () => {
        const bodies: Record<string, unknown>[] = [];
        const api = mockApi((_method, _path, init) => {
            bodies.push(JSON.parse(String(init?.body)));
            return new Response("{}", { status: 201 });
        });
        await signupAction({ request: post({ productNews: "on" }, "192.0.2.70") });
        await signupAction({ request: post({}, "192.0.2.71") });
        api.restore();
        expect(bodies[0]!.productNews).toBe(true);
        expect(bodies[1]).not.toHaveProperty("productNews");
    });

    it("flags the signup for the next page, beside the session cookie", async () => {
        const api = mockApi(
            () =>
                new Response("{}", {
                    status: 201,
                    headers: { "set-cookie": "session=abc; Path=/; HttpOnly" },
                }),
        );
        const response = (await signupAction({ request: post({}, "192.0.2.61") })) as Response;
        api.restore();
        const cookies = response.headers.getSetCookie();
        expect(cookies).toContain("session=abc; Path=/; HttpOnly");
        expect(cookies).toContain("at_just=signed_up; Max-Age=60; Path=/; SameSite=Lax");
    });

    it("turns away a filled-in bot field without asking the API", async () => {
        const api = mockApi(() => new Response("{}", { status: 201 }));
        const result = await signupAction({
            request: post({ leave_blank: "https://spam.example" }, "192.0.2.1"),
        });
        api.restore();

        expect(result).toEqual({ error: "Could not create the account.", reason: "honeypot" });
        expect(api.calls).toEqual([]);
    });

    it("allows two accounts from one network a day, then says why the third waits", async () => {
        const api = mockApi(() => new Response("{}", { status: 201 }));
        const first = await signupAction({ request: post({}, "192.0.2.2") });
        const second = await signupAction({ request: post({}, "192.0.2.2") });
        const third = await signupAction({ request: post({}, "192.0.2.2") });
        api.restore();

        expect(first).toBeInstanceOf(Response);
        expect(second).toBeInstanceOf(Response);
        expect(third).toEqual({
            error: "Two accounts have already been created from this network today. Try again tomorrow, or ask a colleague to invite you.",
            reason: "limit",
        });
        expect(api.calls).toHaveLength(2);
    });

    it("lets no more than two through when many arrive at once", async () => {
        // The API answers slowly, as it does while hashing a password, so every
        // request is in flight before any of them returns.
        const original = globalThis.fetch;
        let calls = 0;
        globalThis.fetch = (async () => {
            calls += 1;
            await new Promise((resolve) => setTimeout(resolve, 50));
            return new Response("{}", { status: 201 });
        }) as typeof fetch;
        const results = await Promise.all(
            Array.from({ length: 5 }, () => signupAction({ request: post({}, "192.0.2.4") })),
        );
        globalThis.fetch = original;

        expect(calls).toBe(2);
        expect(results.filter((result) => result instanceof Response)).toHaveLength(2);
    });

    it("gives the place back when the API cannot be reached", async () => {
        const original = globalThis.fetch;
        globalThis.fetch = (async () => {
            throw new TypeError("fetch failed");
        }) as typeof fetch;
        // Caught and read directly: under the workspace runner, .rejects.toThrow
        // cannot read this TypeError's message, though the error is the same.
        for (let attempt = 0; attempt < 3; attempt++) {
            const error = await signupAction({ request: post({}, "192.0.2.5") }).then(
                () => null,
                (thrown: unknown) => thrown,
            );
            expect((error as Error | null)?.message).toBe("fetch failed");
        }
        globalThis.fetch = original;

        const api = mockApi(() => new Response("{}", { status: 201 }));
        const result = await signupAction({ request: post({}, "192.0.2.5") });
        api.restore();
        expect(result).toBeInstanceOf(Response);
    });

    it("does not count a signup the API refused", async () => {
        const refused = mockApi(
            () =>
                new Response(
                    JSON.stringify({ error: "An account already exists for that email" }),
                    { status: 409 },
                ),
        );
        await signupAction({ request: post({}, "192.0.2.3") });
        await signupAction({ request: post({}, "192.0.2.3") });
        refused.restore();

        const api = mockApi(() => new Response("{}", { status: 201 }));
        const result = await signupAction({ request: post({}, "192.0.2.3") });
        api.restore();
        expect(result).toBeInstanceOf(Response);
    });
});

describe("LoginForm", () => {
    it("offers signup to someone new, without mentioning a code", () => {
        renderInForm(<LoginForm error={null} />);
        expect(screen.getByText(/new here?/i)).toBeTruthy();
        expect(screen.getByRole("link", { name: "Create an account" })).toHaveAttribute(
            "href",
            "/signup",
        );
        expect(screen.queryByText(/invite code/i)).toBeNull();
    });

    it("labels its fields and surfaces errors", async () => {
        const { container } = renderInForm(<LoginForm error="Email or password is incorrect" />);

        expect(screen.getByLabelText(/email/i)).toBeTruthy();
        expect(screen.getByLabelText(/password/i)).toBeTruthy();
        expect(screen.getByRole("alert").textContent).toMatch(/incorrect/i);
        await expectNoAxeViolations(container);
    });

    it("does not reveal whether the email exists", () => {
        renderInForm(<LoginForm error="Email or password is incorrect" />);

        // The API answers identically for an unknown email and a wrong password.
        // A more helpful message here would undo that and turn the form into a way
        // to ask which addresses hold accounts.
        const alert = screen.getByRole("alert").textContent ?? "";
        expect(alert).not.toMatch(/no account|not found|unknown/i);
    });
});

describe("login next", () => {
    async function signInWith(next: string, step = "done") {
        const api = mockApi(
            () =>
                new Response(JSON.stringify({ step }), {
                    status: 200,
                    headers: { "set-cookie": "s=1" },
                }),
        );
        const form = new FormData();
        form.set("email", "a@b.test");
        form.set("password", "a-long-enough-password");
        form.set("next", next);
        const response = (await loginAction({
            request: new Request("http://localhost/login", { method: "POST", body: form }),
        })) as Response;
        api.restore();
        return response.headers.get("location");
    }

    it("returns to the page that asked for sign-in", async () => {
        expect(await signInWith("/invitations/abc")).toBe("/invitations/abc");
    });

    it("ignores a next that leaves the site", async () => {
        expect(await signInWith("//evil.example")).toBe("/projects");
    });

    it("ignores a next holding a tab, which a browser drops to read //evil.example", async () => {
        expect(await signInWith("/\t/evil.example")).toBe("/projects");
    });

    // The password leads to the code or to setup, carrying next.
    it("carries next to the code step and to setup", async () => {
        expect(await signInWith("/invitations/abc", "code")).toBe(
            "/login/code?next=%2Finvitations%2Fabc",
        );
        expect(await signInWith("/invitations/abc", "setup")).toBe(
            "/login/setup?next=%2Finvitations%2Fabc",
        );
    });

    it("carries next through the form", () => {
        renderRoute(<LoginForm error={null} next="/invitations/abc" />);
        expect(document.querySelector("input[name=next]")).toHaveValue("/invitations/abc");
    });
});

describe("logout next", () => {
    async function signOutWith(next: string | null) {
        const api = mockApi(
            () => new Response(null, { status: 204, headers: { "set-cookie": "s=; Max-Age=0" } }),
        );
        const form = new FormData();
        if (next !== null) form.set("next", next);
        const response = (await logoutAction({
            request: new Request("http://localhost/logout", { method: "POST", body: form }),
        })) as Response;
        api.restore();
        return response.headers.get("location");
    }

    it("returns to the invitation that asked for a different login", async () => {
        expect(await signOutWith("/invitations/abc")).toBe("/invitations/abc");
    });

    it("goes to the login form otherwise, and never off the site", async () => {
        expect(await signOutWith(null)).toBe("/login");
        expect(await signOutWith("https://evil.example")).toBe("/login");
    });
});

// The consent box and the Terms.
describe("SignupForm's consent", () => {
    it("offers product news in a box that starts unticked", () => {
        renderInForm(<SignupForm error={null} inviteRequired={false} />);
        const box = screen.getByRole("checkbox", { name: "Send me occasional product news" });
        expect(box).not.toBeChecked();
        expect(box).toHaveAttribute("name", "productNews");
    });

    it("says creating an account accepts the Terms and the privacy policy", () => {
        renderInForm(<SignupForm error={null} inviteRequired={false} />);
        expect(document.body.textContent).toContain(
            "Creating an account accepts the Terms and the privacy policy.",
        );
        // In the form: the shell's footer links the Terms too.
        const form = within(document.querySelector("form")!);
        expect(form.getByRole("link", { name: "Terms" })).toHaveAttribute("href", "/terms");
        expect(form.getByRole("link", { name: "privacy policy" })).toHaveAttribute(
            "href",
            "/privacy",
        );
    });
});

// The API limits failed sign-ins per address. This server calls it, so the
// visitor's address is passed on, read as the signup's is; without it every
// sign-in would share this server's address, and anyone's 30 wrong passwords
// would lock everyone out. A refusal for too many attempts says so.
describe("the login action", () => {
    const before = process.env.TRUST_PROXY_HOPS;
    beforeEach(() => {
        process.env.TRUST_PROXY_HOPS = "1";
    });
    afterEach(() => {
        if (before === undefined) delete process.env.TRUST_PROXY_HOPS;
        else process.env.TRUST_PROXY_HOPS = before;
    });

    function login(address: string) {
        const form = new FormData();
        form.set("email", "ana@example.com");
        form.set("password", "a-long-enough-password");
        return new Request("http://localhost/login", {
            method: "POST",
            body: form,
            headers: { "x-forwarded-for": `203.0.113.250, ${address}` },
        });
    }

    it("passes the visitor's address on to the API", async () => {
        let sent: string | null = null;
        const api = mockApi((_method, _path, init) => {
            sent = new Headers(init?.headers).get("x-forwarded-for");
            return new Response(JSON.stringify({ error: "no" }), { status: 401 });
        });
        await loginAction({ request: login("198.51.100.7") });
        api.restore();
        expect(sent).toBe("198.51.100.7");
    });

    it("says when there have been too many attempts, not that the password is wrong", async () => {
        const api = mockApi(
            () =>
                new Response(
                    JSON.stringify({
                        error: "Too many attempts to sign in. Try again in 15 minutes.",
                    }),
                    { status: 429, headers: { "content-type": "application/json" } },
                ),
        );
        const result = (await loginAction({ request: login("198.51.100.8") })) as { error: string };
        api.restore();
        expect(result.error).toBe("Too many attempts to sign in. Try again in 15 minutes.");
    });
});
