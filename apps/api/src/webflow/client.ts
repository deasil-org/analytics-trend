import { WEBFLOW_SCRIPT } from "./script.ts";

// The Webflow Data API as our Webflow app uses it. Plain fetch, no Webflow library. The token arrives from the code
// exchange, is sealed by the caller and held only until the script is added
// or removed (privacy promise 1.17); nothing here logs it.

const API = "https://api.webflow.com/v2";
const TOKEN_URL = "https://api.webflow.com/oauth/access_token";
const REVOKE_URL = "https://webflow.com/oauth/revoke_authorization";
const REQUEST_TIMEOUT_MS = 30_000;

export type AppliedScript = {
    id: string;
    location: "header" | "footer";
    version: string;
    attributes?: Record<string, string>;
};

export class WebflowError extends Error {
    constructor(
        // auth: Webflow refused the code or the token. sites: the consent gave
        // other than one site. other: anything else Webflow answered.
        readonly kind: "auth" | "sites" | "other",
        readonly status = 0,
        // Counts or names only, never a token or an id: the message is logged.
        detail = "",
    ) {
        super(`webflow ${kind}${status ? ` ${status}` : ""}${detail ? ` (${detail})` : ""}`);
    }
}

export function webflowConfigured(env: NodeJS.ProcessEnv = process.env): boolean {
    return Boolean(env.WEBFLOW_CLIENT_ID && env.WEBFLOW_CLIENT_SECRET);
}

async function request(
    token: string,
    method: "GET" | "POST" | "PUT",
    path: string,
    fetchImpl: typeof fetch,
    body?: unknown,
): Promise<unknown> {
    const response = await fetchImpl(`${API}${path}`, {
        method,
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
        headers: {
            authorization: `Bearer ${token}`,
            accept: "application/json",
            ...(body === undefined ? {} : { "content-type": "application/json" }),
        },
        ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
    if (response.ok) return response.json();
    // For the log: the call, with the site's id masked, and Webflow's reason.
    const call = `${method} ${path.replace(/^\/sites\/[^/]+/, "/sites/:site")}`;
    const reason = await webflowReason(response);
    const detail = reason ? `${call} answered ${reason}` : call;
    throw new WebflowError(
        response.status === 401 || response.status === 403 ? "auth" : "other",
        response.status,
        detail,
    );
}

// Webflow ids are 24 hex characters.
const WEBFLOW_ID = /\b[0-9a-f]{24}\b/g;
const REASON_CHARS = 400;

/**
 * Why Webflow refused a call, from its error body: its code, its message and
 * the fields at fault. It can only quote what we sent (the script's address,
 * its hash, the public write key), never the token, which goes in a header;
 * any Webflow id in it is masked all the same.
 */
async function webflowReason(response: Response): Promise<string> {
    const body = (await response.json().catch(() => null)) as {
        code?: unknown;
        message?: unknown;
        details?: unknown;
    } | null;
    if (!body || typeof body !== "object") return "";
    const parts = [
        typeof body.code === "string" ? `${body.code}:` : "",
        typeof body.message === "string" ? body.message : "",
        Array.isArray(body.details) && body.details.length ? JSON.stringify(body.details) : "",
    ].filter(Boolean);
    const reason = parts.join(" ").replace(WEBFLOW_ID, ":id").replace(/\s+/g, " ").trim();
    return reason.length > REASON_CHARS ? `${reason.slice(0, REASON_CHARS)}…` : reason;
}

/**
 * The access token for the code Webflow sent back to the redirect page.
 *
 * Webflow's own Install button, which the Marketplace uses too, sends people
 * to an authorization link that names no redirect, and Webflow refuses an
 * exchange naming one for such a code. A link that does name the redirect
 * needs it named again. The page can't tell which link was followed, so the
 * exchange asks without it first, and with it if that is refused.
 */
export async function exchangeWebflowCode(
    code: string,
    redirectUri: string,
    fetchImpl: typeof fetch,
    env: NodeJS.ProcessEnv = process.env,
): Promise<string> {
    const ask = (redirect: Record<string, string>) =>
        fetchImpl(TOKEN_URL, {
            method: "POST",
            signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
            headers: {
                "content-type": "application/x-www-form-urlencoded",
                accept: "application/json",
            },
            body: new URLSearchParams({
                client_id: env.WEBFLOW_CLIENT_ID ?? "",
                client_secret: env.WEBFLOW_CLIENT_SECRET ?? "",
                code,
                grant_type: "authorization_code",
                ...redirect,
            }).toString(),
        });
    const refused = (status: number) => status >= 400 && status < 500;
    let response = await ask({});
    if (refused(response.status)) response = await ask({ redirect_uri: redirectUri });
    // A code used twice, expired or made up.
    if (refused(response.status)) throw new WebflowError("auth", response.status);
    if (!response.ok) throw new WebflowError("other", response.status);
    const body = (await response.json()) as { access_token?: unknown };
    if (typeof body.access_token !== "string") throw new WebflowError("other");
    return body.access_token;
}

/**
 * A list on the site, or null when it has none yet: Webflow answers 404, not
 * an empty list, for a site no app has registered or put code on. The site
 * itself was found when the connection was made.
 */
async function listed<T>(token: string, path: string, fetchImpl: typeof fetch): Promise<T | null> {
    try {
        return (await request(token, "GET", path, fetchImpl)) as T;
    } catch (error) {
        if (error instanceof WebflowError && error.status === 404) return null;
        throw error;
    }
}

/** The one site the person gave access to, with its name as Webflow shows it. */
export async function authorizedSite(
    token: string,
    fetchImpl: typeof fetch,
): Promise<{ id: string; name: string }> {
    const introspect = (await request(token, "GET", "/token/introspect", fetchImpl)) as {
        authorization?: { authorizedTo?: { siteIds?: string[] } };
    };
    const ids = introspect.authorization?.authorizedTo?.siteIds ?? [];
    let id = ids.length === 1 ? ids[0] : undefined;
    // Introspection can name no site for a consent that gave one: the sites
    // the token reaches answer then.
    if (!id) {
        const listed = (await request(token, "GET", "/sites", fetchImpl)) as {
            sites?: { id?: string }[];
        };
        const sites = (listed.sites ?? []).filter((site) => typeof site.id === "string");
        if (sites.length !== 1)
            throw new WebflowError("sites", 0, `introspect ${ids.length}, listed ${sites.length}`);
        id = sites[0]!.id!;
    }
    const site = (await request(token, "GET", `/sites/${encodeURIComponent(id)}`, fetchImpl)) as {
        displayName?: string;
        shortName?: string;
    };
    return { id, name: site.displayName || site.shortName || id };
}

/** Our script's id on the site: the one registered for this version, or a new registration. */
export async function ensureRegistered(
    token: string,
    siteId: string,
    fetchImpl: typeof fetch,
): Promise<string> {
    const path = `/sites/${encodeURIComponent(siteId)}/registered_scripts`;
    const list = await listed<{
        registeredScripts?: {
            id: string;
            displayName: string;
            version: string;
            hostedLocation?: string;
        }[];
    }>(token, path, fetchImpl);
    const existing = (list?.registeredScripts ?? []).find(
        (script) =>
            script.displayName === WEBFLOW_SCRIPT.displayName &&
            script.version === WEBFLOW_SCRIPT.version &&
            script.hostedLocation === WEBFLOW_SCRIPT.src,
    );
    if (existing) return existing.id;
    const registered = (await request(token, "POST", `${path}/hosted`, fetchImpl, {
        hostedLocation: WEBFLOW_SCRIPT.src,
        integrityHash: WEBFLOW_SCRIPT.integrity,
        version: WEBFLOW_SCRIPT.version,
        displayName: WEBFLOW_SCRIPT.displayName,
        canCopy: false,
    })) as { id?: unknown };
    if (typeof registered.id !== "string") throw new WebflowError("other");
    return registered.id;
}

// Ours: the id Webflow gives our display name, or the one just registered.
const OUR_ID = WEBFLOW_SCRIPT.displayName.toLowerCase();
const isOurs = (script: AppliedScript, scriptId?: string) =>
    script.id === OUR_ID || script.id === scriptId;

async function applied(
    token: string,
    siteId: string,
    fetchImpl: typeof fetch,
): Promise<AppliedScript[]> {
    const body = await listed<{ scripts?: AppliedScript[] }>(
        token,
        `/sites/${encodeURIComponent(siteId)}/custom_code`,
        fetchImpl,
    );
    return body?.scripts ?? [];
}

// Webflow replaces the whole list, so every other app's script is sent back
// exactly as it came.
async function putScripts(
    token: string,
    siteId: string,
    scripts: AppliedScript[],
    fetchImpl: typeof fetch,
): Promise<void> {
    await request(token, "PUT", `/sites/${encodeURIComponent(siteId)}/custom_code`, fetchImpl, {
        scripts,
    });
}

// Link clicks and file downloads, turned on together as the WordPress plugin
// does: the tag's own attributes, which the script reads.
const LINK_EVENTS = { "data-outbound-links": "true", "data-file-downloads": "true" } as const;

/**
 * Puts our script in every page's head with the write key, in place of any
 * earlier one of ours; with linkEvents, it also counts link clicks to other
 * sites and file downloads; with storage, it keeps a random ID in the browser
 * (the project's Storage setting), and without it stores nothing.
 */
export async function applyScript(
    token: string,
    siteId: string,
    scriptId: string,
    writeKey: string,
    fetchImpl: typeof fetch,
    { linkEvents = false, storage = false }: { linkEvents?: boolean; storage?: boolean } = {},
): Promise<void> {
    const others = (await applied(token, siteId, fetchImpl)).filter(
        (script) => !isOurs(script, scriptId),
    );
    // Webflow takes only data- attributes on an app's script: it refuses
    // crossorigin, and writes the tag itself from the registration.
    const attributes = {
        "data-write-key": writeKey,
        ...(linkEvents ? LINK_EVENTS : {}),
        ...(storage ? { "data-storage": "on" } : {}),
    };
    await putScripts(
        token,
        siteId,
        [
            ...others,
            { id: scriptId, location: "header", version: WEBFLOW_SCRIPT.version, attributes },
        ],
        fetchImpl,
    );
}

/** Takes our script off the site, and leaves everything else. */
export async function removeScript(
    token: string,
    siteId: string,
    fetchImpl: typeof fetch,
): Promise<void> {
    const scripts = await applied(token, siteId, fetchImpl);
    await putScripts(
        token,
        siteId,
        scripts.filter((script) => !isOurs(script)),
        fetchImpl,
    );
}

/** The write key our script carries on the site, and whether it counts link events, if it is there. */
export async function installedScript(
    token: string,
    siteId: string,
    fetchImpl: typeof fetch,
): Promise<{ key: string; linkEvents: boolean } | null> {
    const ours = (await applied(token, siteId, fetchImpl)).find((script) => isOurs(script));
    const key = ours?.attributes?.["data-write-key"];
    if (!key) return null;
    return {
        key,
        linkEvents: Object.entries(LINK_EVENTS).every(
            ([name, value]) => ours.attributes?.[name] === value,
        ),
    };
}

/**
 * Whether Webflow still takes the token: false once it refuses it, as it does
 * when the app is uninstalled or its access revoked. Any other failure throws,
 * so a Webflow outage never ends anyone's access.
 */
export async function tokenHolds(token: string, fetchImpl: typeof fetch): Promise<boolean> {
    try {
        await request(token, "GET", "/token/introspect", fetchImpl);
        return true;
    } catch (error) {
        if (error instanceof WebflowError && error.kind === "auth") return false;
        throw error;
    }
}

/** Ends the token at Webflow. Best effort: the row holding it is deleted either way. */
export async function revokeWebflow(
    token: string,
    fetchImpl: typeof fetch,
    env: NodeJS.ProcessEnv = process.env,
): Promise<void> {
    try {
        await fetchImpl(REVOKE_URL, {
            method: "POST",
            signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
            headers: { "content-type": "application/json" },
            body: JSON.stringify({
                client_id: env.WEBFLOW_CLIENT_ID ?? "",
                client_secret: env.WEBFLOW_CLIENT_SECRET ?? "",
                access_token: token,
            }),
        });
    } catch {
        // Nothing to do: the token is forgotten here regardless.
    }
}
