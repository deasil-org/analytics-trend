// A Webflow that answers the calls the client makes, and records them, for
// the client's and the routes' tests. Its state is what one site holds.

export type FakeScript = {
    id: string;
    location: "header" | "footer";
    version: string;
    attributes?: Record<string, string>;
};
export type FakeRegistered = {
    id: string;
    displayName: string;
    version: string;
    hostedLocation: string;
    integrityHash: string;
};

export const FAKE_TOKEN = "webflow-access-secret-0f9e8d";

export function fakeWebflow(
    options: {
        siteIds?: string[];
        // The sites GET /v2/sites lists for the token: the introspected ones unless given.
        listedSites?: string[];
        applied?: FakeScript[];
        registered?: FakeRegistered[];
        // A site no app has put code on yet: Webflow answers its custom_code with 404
        // until the first PUT.
        noCustomCode?: boolean;
        // The same for its registered scripts: 404 until one is registered.
        noRegisteredScripts?: boolean;
        // Make the PUT to custom_code fail with this status.
        failPut?: number;
        // Make the code exchange fail with this status.
        failExchange?: number;
        // The redirect the authorization link named, or null for a link that named
        // none, as Webflow's own Install button gives. Webflow then refuses an
        // exchange whose redirect_uri differs, one sent with a link that named none
        // included. Left out, any exchange is accepted.
        linkRedirect?: string | null;
        // The tokens each exchange gives, in turn, the last one again once they run
        // out; every one is taken until it is revoked or the app uninstalled.
        tokens?: string[];
    } = {},
) {
    const state = {
        applied: options.applied ?? [],
        registered: options.registered ?? [],
        puts: [] as FakeScript[][],
        revoked: [] as string[],
        exchanged: [] as Record<string, string>[],
        calls: [] as string[],
        // Tokens Webflow no longer takes: revoked, or ended by an uninstall.
        dead: new Set<string>(),
        // Webflow answering 500 to every API call, as in an outage.
        down: false,
    };
    const tokens = options.tokens ?? [FAKE_TOKEN];
    let issued = 0;
    /** The app uninstalled from the site: Webflow takes none of its tokens any more. */
    const uninstall = () => {
        for (const token of tokens) state.dead.add(token);
    };
    const siteIds = options.siteIds ?? ["site-1"];
    const json = (body: unknown, status = 200) =>
        new Response(JSON.stringify(body), {
            status,
            headers: { "content-type": "application/json" },
        });

    const fetchImpl = (async (input: string | URL | Request, init?: RequestInit) => {
        const url = new URL(String(input));
        const method = init?.method ?? "GET";
        state.calls.push(`${method} ${url.pathname}`);
        const bearer = new Headers(init?.headers).get("authorization")?.replace(/^Bearer /, "");
        const authorized =
            bearer !== undefined && tokens.includes(bearer) && !state.dead.has(bearer);

        if (url.href === "https://api.webflow.com/oauth/access_token") {
            state.exchanged.push(Object.fromEntries(new URLSearchParams(String(init?.body))));
            if (options.failExchange) return json({ error: "invalid_grant" }, options.failExchange);
            const sent = state.exchanged.at(-1)?.redirect_uri ?? null;
            if (options.linkRedirect !== undefined && sent !== options.linkRedirect)
                return json({ error: "invalid_grant" }, 400);
            const token = tokens[Math.min(issued++, tokens.length - 1)]!;
            state.dead.delete(token);
            return json({ access_token: token, token_type: "bearer" });
        }
        if (url.href === "https://webflow.com/oauth/revoke_authorization") {
            const token = (JSON.parse(String(init?.body)) as { access_token: string }).access_token;
            state.revoked.push(token);
            state.dead.add(token);
            return json({ did_revoke: true });
        }
        if (url.hostname !== "api.webflow.com") throw new Error(`unexpected ${url}`);
        if (state.down) return json({ message: "internal error" }, 500);
        if (!authorized) return json({ message: "unauthorized" }, 401);

        if (url.pathname === "/v2/sites" && method === "GET") {
            return json({
                sites: (options.listedSites ?? siteIds).map((id) => ({
                    id,
                    displayName: "Acme Bakery",
                    shortName: "acme-bakery",
                })),
            });
        }
        if (url.pathname === "/v2/token/introspect") {
            return json({
                authorization: {
                    grantType: "authorization_code",
                    scope: "sites:read,custom_code:read,custom_code:write",
                    authorizedTo: { siteIds, workspaceIds: [], userIds: [] },
                },
            });
        }
        const site = /^\/v2\/sites\/([^/]+)(\/.*)?$/.exec(url.pathname);
        if (!site) throw new Error(`unexpected ${url}`);
        const [, siteId, rest = ""] = site;
        if (rest === "")
            return json({ id: siteId, displayName: "Acme Bakery", shortName: "acme-bakery" });
        if (rest === "/registered_scripts" && method === "GET") {
            if (options.noRegisteredScripts && state.registered.length === 0)
                return json(
                    { code: "resource_not_found", message: "Requested resource not found" },
                    404,
                );
            return json({
                registeredScripts: state.registered,
                pagination: { limit: 100, offset: 0, total: state.registered.length },
            });
        }
        if (rest === "/registered_scripts/hosted" && method === "POST") {
            const body = JSON.parse(String(init?.body)) as Omit<FakeRegistered, "id">;
            const registered = { ...body, id: body.displayName.toLowerCase() };
            state.registered.push(registered);
            return json(registered, 201);
        }
        if (rest === "/custom_code" && method === "GET") {
            if (options.noCustomCode && state.puts.length === 0)
                return json(
                    { code: "resource_not_found", message: "Requested resource not found" },
                    404,
                );
            return json({ scripts: state.applied });
        }
        if (rest === "/custom_code" && method === "PUT") {
            if (options.failPut) {
                // As Webflow refuses a change: a code, a message and the fields at fault.
                return json(
                    {
                        code: "validation_error",
                        message: "Validation Error",
                        externalReference: null,
                        details: [
                            {
                                param: "scripts",
                                description: "site 64b5f0c8c9e1c9d440e8d8c3 refuses it",
                            },
                        ],
                    },
                    options.failPut,
                );
            }
            const scripts = (JSON.parse(String(init?.body)) as { scripts: FakeScript[] }).scripts;
            // Webflow's rule, as it answered our app in production.
            const allowed = scripts.every((script) =>
                Object.entries(script.attributes ?? {}).every(
                    ([key, value]) => key.startsWith("data-") && typeof value === "string",
                ),
            );
            if (!allowed) {
                return json(
                    {
                        code: "bad_request",
                        message:
                            "Bad Request: script.attributes must be key-value pairs of strings where each key is prefixed with 'data-'",
                    },
                    400,
                );
            }
            state.puts.push(scripts);
            state.applied = scripts;
            return json({ scripts });
        }
        throw new Error(`unexpected ${method} ${url}`);
    }) as typeof fetch;

    return { fetch: fetchImpl, state, uninstall };
}
