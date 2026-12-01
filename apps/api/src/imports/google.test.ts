import { describe, expect, it } from "vitest";
import {
    exchangeCode,
    freshTokens,
    googleAuthUrl,
    googleConfigured,
    GoogleError,
    listProperties,
} from "./google.ts";

// Signing in to Google for an import: the OAuth web flow
// with PKCE, read-only access to Analytics, and the properties it can read.

type Call = { url: string; init?: RequestInit };
function fakeFetch(answers: (call: Call) => Response): { fetch: typeof fetch; calls: Call[] } {
    const calls: Call[] = [];
    const fake = (async (input: string | URL | Request, init?: RequestInit) => {
        const call = { url: String(input), init };
        calls.push(call);
        return answers(call);
    }) as typeof fetch;
    return { fetch: fake, calls };
}
const json = (body: unknown, status = 200, headers: Record<string, string> = {}) =>
    new Response(JSON.stringify(body), {
        status,
        headers: { "content-type": "application/json", ...headers },
    });

const ENV = { GOOGLE_CLIENT_ID: "client-1", GOOGLE_CLIENT_SECRET: "secret-1" } as NodeJS.ProcessEnv;

describe("googleConfigured", () => {
    it("needs both the client id and secret", () => {
        expect(googleConfigured(ENV)).toBe(true);
        expect(googleConfigured({ GOOGLE_CLIENT_ID: "x" } as NodeJS.ProcessEnv)).toBe(false);
    });
});

describe("googleAuthUrl", () => {
    it("asks for read-only Analytics, offline, with an S256 challenge and the state", () => {
        const url = new URL(
            googleAuthUrl(
                {
                    state: "st",
                    verifier: "v".repeat(43),
                    redirectUri: "https://app.example/api/imports/google/callback",
                },
                ENV,
            ),
        );
        expect(url.origin + url.pathname).toBe("https://accounts.google.com/o/oauth2/v2/auth");
        expect(Object.fromEntries(url.searchParams)).toMatchObject({
            client_id: "client-1",
            redirect_uri: "https://app.example/api/imports/google/callback",
            response_type: "code",
            scope: "https://www.googleapis.com/auth/analytics.readonly",
            access_type: "offline",
            prompt: "consent",
            state: "st",
            code_challenge_method: "S256",
        });
        // base64url SHA-256 of 43 v's.
        expect(url.searchParams.get("code_challenge")).toMatch(/^[A-Za-z0-9_-]{43}$/);
    });
});

describe("exchangeCode and freshTokens", () => {
    it("exchanges the code with the verifier", async () => {
        const { fetch, calls } = fakeFetch(() =>
            json({ access_token: "at", refresh_token: "rt", expires_in: 3600 }),
        );
        const tokens = await exchangeCode(
            { code: "c", verifier: "ver", redirectUri: "https://r" },
            fetch,
            ENV,
            () => 1_000,
        );
        expect(tokens).toEqual({ access: "at", refresh: "rt", expiresAt: 1_000 + 3_600_000 });
        expect(calls[0]!.url).toBe("https://oauth2.googleapis.com/token");
        const body = new URLSearchParams(String(calls[0]!.init?.body));
        expect(Object.fromEntries(body)).toMatchObject({
            grant_type: "authorization_code",
            code: "c",
            code_verifier: "ver",
            client_id: "client-1",
            client_secret: "secret-1",
        });
    });

    it("refreshes a minute before expiry, and not before", async () => {
        const { fetch, calls } = fakeFetch(() => json({ access_token: "at2", expires_in: 3600 }));
        const tokens = { access: "at", refresh: "rt", expiresAt: 100_000 };
        expect(await freshTokens(tokens, fetch, ENV, () => 30_000)).toBe(tokens);
        expect(calls).toHaveLength(0);
        expect(await freshTokens(tokens, fetch, ENV, () => 50_000)).toEqual({
            access: "at2",
            refresh: "rt",
            expiresAt: 50_000 + 3_600_000,
        });
        expect(new URLSearchParams(String(calls[0]!.init?.body)).get("grant_type")).toBe(
            "refresh_token",
        );
    });

    it("a refused refresh is a sign-in error", async () => {
        const { fetch } = fakeFetch(() => json({ error: "invalid_grant" }, 400));
        await expect(
            freshTokens({ access: "at", refresh: "rt", expiresAt: 0 }, fetch, ENV, () => 1),
        ).rejects.toMatchObject({ kind: "auth" });
    });
});

describe("listProperties", () => {
    it("lists every account's properties across pages", async () => {
        const { fetch, calls } = fakeFetch((call) =>
            call.url.includes("pageToken=p2")
                ? json({
                      accountSummaries: [
                          {
                              account: "accounts/2",
                              displayName: "Shop",
                              propertySummaries: [
                                  { property: "properties/22", displayName: "Shop GA4" },
                              ],
                          },
                      ],
                  })
                : json({
                      accountSummaries: [
                          {
                              account: "accounts/1",
                              displayName: "Blog",
                              propertySummaries: [
                                  { property: "properties/11", displayName: "Blog GA4" },
                              ],
                          },
                      ],
                      nextPageToken: "p2",
                  }),
        );
        expect(
            await listProperties({ access: "at", refresh: null, expiresAt: Infinity }, fetch),
        ).toEqual([
            { id: "11", name: "Blog GA4", account: "Blog" },
            { id: "22", name: "Shop GA4", account: "Shop" },
        ]);
        expect(calls[0]!.url).toContain(
            "https://analyticsadmin.googleapis.com/v1beta/accountSummaries",
        );
        expect(new Headers(calls[0]!.init?.headers).get("authorization")).toBe("Bearer at");
    });

    it("a 401 is a sign-in error and a 429 a quota error with its wait", async () => {
        const unauthorised = fakeFetch(() => json({}, 401));
        await expect(
            listProperties(
                { access: "at", refresh: null, expiresAt: Infinity },
                unauthorised.fetch,
            ),
        ).rejects.toMatchObject({ kind: "auth" });
        const busy = fakeFetch(() => json({}, 429, { "retry-after": "12" }));
        const error = await listProperties(
            { access: "at", refresh: null, expiresAt: Infinity },
            busy.fetch,
        ).catch((caught: unknown) => caught);
        expect(error).toBeInstanceOf(GoogleError);
        expect(error).toMatchObject({ kind: "quota", retryAfterMs: 12_000 });
    });
});

describe("a request that hangs", () => {
    it("gives up after a time limit, so the job can retry it", async () => {
        const { fetch, calls } = fakeFetch(() => json({ accountSummaries: [] }));
        await listProperties({ access: "at", refresh: null, expiresAt: Infinity }, fetch);
        expect(calls[0]!.init?.signal).toBeInstanceOf(AbortSignal);
    });
});
