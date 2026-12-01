import { createHash } from "node:crypto";

// Signing in to Google for an import: the OAuth web flow with
// PKCE, read-only Analytics access, and the GA4 properties it can read. Plain
// fetch, no Google library. The tokens are sealed by the caller and held only
// while the import needs them (privacy promise 1.6); nothing here logs them.

export const GOOGLE_SCOPE = "https://www.googleapis.com/auth/analytics.readonly";
const AUTH_URL = "https://accounts.google.com/o/oauth2/v2/auth";
const TOKEN_URL = "https://oauth2.googleapis.com/token";
const ADMIN_URL = "https://analyticsadmin.googleapis.com/v1beta/accountSummaries";
const REFRESH_EARLY_MS = 60_000;
const DEFAULT_WAIT_MS = 60_000;
// A request that hangs gives up after this, so the job can retry it.
export const REQUEST_TIMEOUT_MS = 60_000;

export type GoogleTokens = { access: string; refresh: string | null; expiresAt: number };

export class GoogleError extends Error {
    constructor(
        readonly kind: "auth" | "quota" | "other",
        readonly status: number,
        readonly retryAfterMs?: number,
    ) {
        super(`google ${kind} ${status}`);
    }
}

export function googleConfigured(env: NodeJS.ProcessEnv = process.env): boolean {
    return Boolean(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET);
}

const challengeOf = (verifier: string) => createHash("sha256").update(verifier).digest("base64url");

export function googleAuthUrl(
    input: { state: string; verifier: string; redirectUri: string },
    env: NodeJS.ProcessEnv = process.env,
): string {
    const url = new URL(AUTH_URL);
    url.search = new URLSearchParams({
        client_id: env.GOOGLE_CLIENT_ID ?? "",
        redirect_uri: input.redirectUri,
        response_type: "code",
        scope: GOOGLE_SCOPE,
        access_type: "offline",
        prompt: "consent",
        state: input.state,
        code_challenge: challengeOf(input.verifier),
        code_challenge_method: "S256",
    }).toString();
    return url.toString();
}

/** The error a failed Google response means. */
export function googleErrorOf(response: Response): GoogleError {
    if (response.status === 429) {
        const seconds = Number(response.headers.get("retry-after"));
        return new GoogleError(
            "quota",
            429,
            Number.isFinite(seconds) && seconds > 0 ? seconds * 1000 : DEFAULT_WAIT_MS,
        );
    }
    if (response.status === 401 || response.status === 403)
        return new GoogleError("auth", response.status);
    return new GoogleError("other", response.status);
}

async function tokenRequest(
    params: Record<string, string>,
    fetchImpl: typeof fetch,
    env: NodeJS.ProcessEnv,
): Promise<Record<string, unknown>> {
    const response = await fetchImpl(TOKEN_URL, {
        method: "POST",
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
        headers: { "content-type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({
            ...params,
            client_id: env.GOOGLE_CLIENT_ID ?? "",
            client_secret: env.GOOGLE_CLIENT_SECRET ?? "",
        }).toString(),
    });
    // A refused code or refresh token means signing in again.
    if (response.status === 400) throw new GoogleError("auth", 400);
    if (!response.ok) throw googleErrorOf(response);
    return (await response.json()) as Record<string, unknown>;
}

function tokensOf(
    body: Record<string, unknown>,
    refresh: string | null,
    now: number,
): GoogleTokens {
    if (typeof body.access_token !== "string") throw new GoogleError("other", 200);
    const expiresIn = typeof body.expires_in === "number" ? body.expires_in : 3600;
    return {
        access: body.access_token,
        refresh: typeof body.refresh_token === "string" ? body.refresh_token : refresh,
        expiresAt: now + expiresIn * 1000,
    };
}

export async function exchangeCode(
    input: { code: string; verifier: string; redirectUri: string },
    fetchImpl: typeof fetch = fetch,
    env: NodeJS.ProcessEnv = process.env,
    now: () => number = Date.now,
): Promise<GoogleTokens> {
    const body = await tokenRequest(
        {
            grant_type: "authorization_code",
            code: input.code,
            code_verifier: input.verifier,
            redirect_uri: input.redirectUri,
        },
        fetchImpl,
        env,
    );
    return tokensOf(body, null, now());
}

/** The tokens as they are, or refreshed when they expire within a minute. */
export async function freshTokens(
    tokens: GoogleTokens,
    fetchImpl: typeof fetch = fetch,
    env: NodeJS.ProcessEnv = process.env,
    now: () => number = Date.now,
): Promise<GoogleTokens> {
    if (now() < tokens.expiresAt - REFRESH_EARLY_MS) return tokens;
    if (!tokens.refresh) throw new GoogleError("auth", 401);
    const body = await tokenRequest(
        { grant_type: "refresh_token", refresh_token: tokens.refresh },
        fetchImpl,
        env,
    );
    return tokensOf(body, tokens.refresh, now());
}

const REVOKE_URL = "https://oauth2.googleapis.com/revoke";

/**
 * Ends the access Google gave, so the person's Google account no longer lists
 * AnalyticsTrend as able to read their Analytics. Never throws: the sealed
 * tokens are deleted whatever Google answers.
 */
export async function revokeGoogle(
    tokens: GoogleTokens,
    fetchImpl: typeof fetch = fetch,
): Promise<void> {
    try {
        await fetchImpl(REVOKE_URL, {
            method: "POST",
            headers: { "content-type": "application/x-www-form-urlencoded" },
            body: new URLSearchParams({ token: tokens.refresh ?? tokens.access }).toString(),
            signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
        });
    } catch {
        // Google keeps the grant until it expires or the person removes it.
    }
}

/** A request to a Google API with the access token. */
export async function googleRequest(
    tokens: GoogleTokens,
    url: string,
    init: RequestInit,
    fetchImpl: typeof fetch,
): Promise<unknown> {
    const headers = new Headers(init.headers);
    headers.set("authorization", `Bearer ${tokens.access}`);
    const response = await fetchImpl(url, {
        ...init,
        headers,
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
    if (!response.ok) throw googleErrorOf(response);
    return response.json();
}

type Summaries = {
    accountSummaries?: {
        displayName?: string;
        propertySummaries?: { property?: string; displayName?: string }[];
    }[];
    nextPageToken?: string;
};

/** Every GA4 property the signed-in Google account can read. */
export async function listProperties(
    tokens: GoogleTokens,
    fetchImpl: typeof fetch = fetch,
): Promise<{ id: string; name: string; account: string }[]> {
    const properties: { id: string; name: string; account: string }[] = [];
    let pageToken: string | undefined;
    do {
        const url = new URL(ADMIN_URL);
        url.searchParams.set("pageSize", "200");
        if (pageToken) url.searchParams.set("pageToken", pageToken);
        const page = (await googleRequest(
            tokens,
            url.toString(),
            { method: "GET" },
            fetchImpl,
        )) as Summaries;
        for (const account of page.accountSummaries ?? []) {
            for (const property of account.propertySummaries ?? []) {
                const id = property.property?.replace(/^properties\//, "");
                if (id)
                    properties.push({
                        id,
                        name: property.displayName ?? id,
                        account: account.displayName ?? "",
                    });
            }
        }
        pageToken = page.nextPageToken || undefined;
    } while (pageToken);
    return properties;
}
