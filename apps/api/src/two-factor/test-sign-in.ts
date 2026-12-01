import { TOTP } from "otpauth";
import type { InjectOptions, LightMyRequestResponse } from "fastify";
import type { buildApp } from "../app.ts";
import { prisma } from "../db.ts";
import { factorOf, saveFactor } from "./store.ts";

// For tests only: a full sign-in, password then code, as every signed-in test
// now needs. A login with no factor is given a fixed test
// one first. Its last used step is cleared each time, so a test may sign the
// same login in twice within one 30-second step.

export const TEST_SECRET = "KRSXG5CTMVRXEZLUKN2XAZLSKNSWG4TF";

type App = ReturnType<typeof buildApp>;

/** POST /api/login with these options, then the code; the code's answer, or the login's if it failed. */
export async function injectSignIn(
    app: App,
    options: Omit<InjectOptions, "method" | "url">,
): Promise<LightMyRequestResponse> {
    const payload = (options.payload ?? {}) as { email?: string };
    const user = payload.email
        ? await prisma.user.findUnique({ where: { email: payload.email.trim().toLowerCase() } })
        : null;
    if (user) {
        if (!(await factorOf(user.id))) await saveFactor(user.id, TEST_SECRET);
        await prisma.user.update({ where: { id: user.id }, data: { totpLastStep: null } });
    }

    const login = await app.inject({ ...options, method: "POST", url: "/api/login" });
    if (login.statusCode !== 200 || !user) return login;

    const factor = await factorOf(user.id);
    const code = new TOTP({
        secret: factor!.secret,
        algorithm: "SHA1",
        digits: 6,
        period: 30,
    }).generate();
    const cookie = String(login.headers["set-cookie"]).split(";")[0]!;
    return app.inject({
        method: "POST",
        url: "/api/login/code",
        headers: { cookie },
        payload: { code },
    });
}

/**
 * A request that starts setup, such as sign-up or an invitation, then setup
 * itself: the request's own answer, carrying the signed-in session's cookie.
 */
export async function injectSetUp(
    app: App,
    options: InjectOptions,
): Promise<LightMyRequestResponse> {
    const response = await app.inject(options);
    if (response.statusCode >= 300 || !response.headers["set-cookie"]) return response;

    const cookie = String(response.headers["set-cookie"]).split(";")[0]!;
    const shown = await app.inject({ method: "GET", url: "/api/login/setup", headers: { cookie } });
    const jar = String(shown.headers["set-cookie"] ?? cookie).split(";")[0]!;
    const secret = String(shown.json().key).replace(/ /g, "");
    const code = new TOTP({ secret, algorithm: "SHA1", digits: 6, period: 30 }).generate();
    const done = await app.inject({
        method: "POST",
        url: "/api/login/setup",
        headers: { cookie: jar },
        payload: { code },
    });
    response.headers["set-cookie"] = done.headers["set-cookie"];
    return response;
}

/** The signed-in session, as a Cookie header. */
export async function signInWithCode(app: App, email: string, password: string): Promise<string> {
    const response = await injectSignIn(app, { payload: { email, password } });
    return String(response.headers["set-cookie"] ?? "").split(";")[0]!;
}
