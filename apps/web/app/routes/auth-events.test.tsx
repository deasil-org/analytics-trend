import { render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { SiteTracker } from "../lib/analytics.ts";
import { mockApi } from "../lib/test-fixtures.ts";
import { usePasswordResetRequested } from "./forgot-password.tsx";
import { action as loginAction, useLoginEvents } from "./login.tsx";
import { action as signupAction, useSignupFailed, type SignupResult } from "./signup.tsx";

// Whether people who reach the auth forms get through them: a failed signup with why, a failed sign-in, a sign-in, and a reset
// asked for and finished. Nothing typed is ever sent, and a failed sign-in
// never says whether the email exists.

function form(fields: Record<string, string>) {
    const body = new FormData();
    for (const [key, value] of Object.entries(fields)) body.set(key, value);
    return body;
}

describe("the signup action's reason for failing", () => {
    const before = process.env.TRUST_PROXY_HOPS;
    beforeEach(() => {
        process.env.TRUST_PROXY_HOPS = "1";
    });
    afterEach(() => {
        if (before === undefined) delete process.env.TRUST_PROXY_HOPS;
        else process.env.TRUST_PROXY_HOPS = before;
    });

    function post(address: string, fields: Record<string, string> = {}) {
        return new Request("http://localhost/signup", {
            method: "POST",
            body: form({
                accountName: "Acme",
                email: "a@b.test",
                password: "a-long-enough-password",
                ...fields,
            }),
            headers: { "x-forwarded-for": address },
        });
    }

    it.each([
        [400, "invalid"],
        [403, "invalid"],
        [409, "email_taken"],
        [500, "error"],
    ])("files an API %i as %s, never the API's own words", async (status, reason) => {
        const api = mockApi(
            () => new Response(JSON.stringify({ error: "whatever the API said" }), { status }),
        );
        const result = await signupAction({ request: post(`192.0.2.${70 + (status % 100)}`) });
        api.restore();
        expect(result).toMatchObject({ reason });
    });

    it("files a filled-in bot field as honeypot", async () => {
        const result = await signupAction({ request: post("192.0.2.80", { leave_blank: "x" }) });
        expect(result).toMatchObject({ reason: "honeypot" });
    });

    it("files the per-network limit as limit", async () => {
        const api = mockApi(() => new Response("{}", { status: 201 }));
        await signupAction({ request: post("192.0.2.81") });
        await signupAction({ request: post("192.0.2.81") });
        const third = await signupAction({ request: post("192.0.2.81") });
        api.restore();
        expect(third).toMatchObject({ reason: "limit" });
    });
});

describe("useSignupFailed", () => {
    function Probe({ result, track }: { result: SignupResult | undefined; track: SiteTracker }) {
        useSignupFailed(result, track);
        return null;
    }

    it("sends signup_failed with the reason, once per failed submission", () => {
        const track = vi.fn();
        const first = {
            error: "Password must be at least 12 characters",
            reason: "invalid",
        } as const;
        const { rerender } = render(<Probe result={undefined} track={track} />);
        rerender(<Probe result={first} track={track} />);
        rerender(<Probe result={first} track={track} />);
        // The same mistake twice is two submissions, and two failures.
        rerender(<Probe result={{ ...first }} track={track} />);

        expect(track.mock.calls).toEqual([
            ["signup_failed", { reason: "invalid" }],
            ["signup_failed", { reason: "invalid" }],
        ]);
    });

    it("sends nothing before anything has been submitted", () => {
        const track = vi.fn();
        render(<Probe result={undefined} track={track} />);
        expect(track).not.toHaveBeenCalled();
    });
});

describe("the login action", () => {
    function post(password: string) {
        return new Request("http://localhost/login", {
            method: "POST",
            body: form({ email: "a@b.test", password }),
        });
    }

    it("flags a sign-in for the next page, beside the session cookie", async () => {
        const api = mockApi(
            () =>
                new Response(JSON.stringify({ step: "done" }), {
                    status: 200,
                    headers: { "set-cookie": "session=abc; Path=/; HttpOnly" },
                }),
        );
        const response = (await loginAction({
            request: post("a-long-enough-password"),
        })) as Response;
        api.restore();
        const cookies = response.headers.getSetCookie();
        expect(cookies).toContain("session=abc; Path=/; HttpOnly");
        expect(cookies).toContain("at_just=signed_in; Max-Age=60; Path=/; SameSite=Lax");
    });

    it("sets no flag until the code is in", async () => {
        const api = mockApi(
            () =>
                new Response(JSON.stringify({ step: "code" }), {
                    status: 200,
                    headers: { "set-cookie": "session=p; Path=/; HttpOnly" },
                }),
        );
        const response = (await loginAction({
            request: post("a-long-enough-password"),
        })) as Response;
        api.restore();
        expect(response.headers.get("location")).toBe("/login/code");
        expect(response.headers.getSetCookie().join()).not.toContain("at_just=");
    });

    it("sets no flag when the sign-in failed", async () => {
        const api = mockApi(
            () =>
                new Response(JSON.stringify({ error: "Email or password is incorrect" }), {
                    status: 401,
                }),
        );
        const result = await loginAction({ request: post("wrong-password-here") });
        api.restore();
        expect(result).toEqual({ error: "Email or password is incorrect" });
    });
});

describe("useLoginEvents", () => {
    function Probe({
        result,
        reset,
        track,
    }: {
        result: { error: string } | undefined;
        reset: boolean;
        track: SiteTracker;
    }) {
        useLoginEvents(result, reset, track);
        return null;
    }

    it("sends sign_in_failed with nothing about the address, once per failed submission", () => {
        const track = vi.fn();
        const failed = { error: "Email or password is incorrect" };
        const { rerender } = render(<Probe result={undefined} reset={false} track={track} />);
        rerender(<Probe result={failed} reset={false} track={track} />);
        rerender(<Probe result={failed} reset={false} track={track} />);
        expect(track.mock.calls).toEqual([["sign_in_failed"]]);
    });

    it("sends password_reset_completed when the reset page sent someone here, once", () => {
        const track = vi.fn();
        const { rerender } = render(<Probe result={undefined} reset track={track} />);
        rerender(<Probe result={undefined} reset track={track} />);
        expect(track.mock.calls).toEqual([["password_reset_completed"]]);
    });

    it("sends nothing on an ordinary visit", () => {
        const track = vi.fn();
        render(<Probe result={undefined} reset={false} track={track} />);
        expect(track).not.toHaveBeenCalled();
    });
});

describe("usePasswordResetRequested", () => {
    function Probe({
        result,
        track,
    }: {
        result: { sent: boolean; error: string | null } | undefined;
        track: SiteTracker;
    }) {
        usePasswordResetRequested(result, track);
        return null;
    }

    it("sends password_reset_requested once the form has gone, and not for a blank one", () => {
        const track = vi.fn();
        const { rerender } = render(<Probe result={undefined} track={track} />);
        rerender(
            <Probe
                result={{ sent: false, error: "Enter the email address you signed up with" }}
                track={track}
            />,
        );
        const sent = { sent: true, error: null };
        rerender(<Probe result={sent} track={track} />);
        rerender(<Probe result={sent} track={track} />);
        expect(track.mock.calls).toEqual([["password_reset_requested"]]);
    });
});
