import type { AccountContext, ProjectContext, ProjectSummary, Role } from "./dashboard.ts";
import type { SiteInfo } from "./site.tsx";

// Shared by the dashboard tests: one account with a live website and an
// extension still waiting for its first event, which between them exercise
// every state the shell and the headers can be in.

export const NOW = "2026-09-21T12:00:00.000Z";

export const SITE: ProjectSummary = {
    id: "p-site",
    name: "My Site",
    kind: "web",
    createdAt: "2026-09-01T00:00:00.000Z",
    lastEventAt: "2026-09-21T11:57:00.000Z",
    events7d: 1234,
    visitors7d: 87,
    hasVersions: false,
    series: Array.from({ length: 14 }, (_, index) => ({
        day: `2026-09-${String(8 + index).padStart(2, "0")}`,
        count: index * 10,
    })),
};

export const EXTENSION: ProjectSummary = {
    id: "p-ext",
    name: "My Extension",
    kind: "extension",
    createdAt: "2026-09-20T00:00:00.000Z",
    lastEventAt: null,
    events7d: 0,
    visitors7d: 0,
    hasVersions: true,
    series: Array.from({ length: 14 }, (_, index) => ({
        day: `2026-09-${String(8 + index).padStart(2, "0")}`,
        count: 0,
    })),
};

export const APP: ProjectSummary = { ...EXTENSION, id: "p-app", name: "My App", kind: "app" };

const ACME = {
    id: "a1",
    name: "Acme",
    role: "admin",
    isOrganization: false,
    timeZone: "UTC",
    tokensAllowed: true,
} as const;

export const ACCOUNT: AccountContext = {
    me: {
        userId: "u1",
        locale: "en",
        email: "founder@acme.test",
        isOperator: false,
        account: ACME,
        accounts: [ACME],
        pendingDomains: null,
        emailConfirmed: true,
    },
    projects: [SITE, EXTENSION],
    now: NOW,
};

// The same context as a member with another role sees it, for the tests that
// check what each role is shown.
export function asRole<T extends AccountContext>(context: T, role: Role): T {
    // An Admin may always use access tokens; anyone else has the switch off.
    const account = { ...context.me.account, role, tokensAllowed: role === "admin" };
    return { ...context, me: { ...context.me, account, accounts: [account] } };
}

export function projectContext(project: ProjectSummary = SITE): ProjectContext {
    return { ...ACCOUNT, project, apiBase: `/api/projects/${project.id}` };
}

// init is passed through so a test can read the body an action sent.
type Route = (method: string, path: string, init?: RequestInit) => Response | undefined;

/**
 * Replaces fetch with a router over the API paths a loader calls, and hands
 * back the calls made. Unmatched paths answer 404, so a loader asking for
 * something the test did not expect fails loudly instead of hanging.
 */
export function mockApi(route: Route): { calls: string[]; restore: () => void } {
    const original = globalThis.fetch;
    const calls: string[] = [];

    globalThis.fetch = (async (url: string | URL | Request, init?: RequestInit) => {
        const method = init?.method ?? "GET";
        const path = new URL(String(url)).pathname + new URL(String(url)).search;
        calls.push(`${method} ${path}`);
        return route(method, path, init) ?? new Response("Not found", { status: 404 });
    }) as typeof fetch;

    return { calls, restore: () => (globalThis.fetch = original) };
}

export function json(body: unknown, status = 200): Response {
    return new Response(JSON.stringify(body), {
        status,
        headers: { "content-type": "application/json" },
    });
}

// The two calls every signed-in loader makes first.
export function accountRoutes(method: string, path: string): Response | undefined {
    return accountRoutesAs("admin")(method, path);
}

// The same two calls, for a member with another role.
export function accountRoutesAs(role: Role) {
    return (method: string, path: string): Response | undefined => meRoutes(role, method, path);
}

function meRoutes(role: Role, method: string, path: string): Response | undefined {
    if (method !== "GET") return undefined;
    if (path === "/api/me") {
        const account = {
            id: "a1",
            name: "Acme",
            role,
            isOrganization: false,
            timeZone: "UTC",
            tokensAllowed: role === "admin",
        };
        // The shape the real /api/me answers with (apps/api accounts/routes.ts).
        return json({
            userId: "u1",
            email: "founder@acme.test",
            isOperator: false,
            account,
            accounts: [account],
            usage: { plan: "trial", state: "ok" },
            billing: { stage: "off", until: null, pastDue: false },
            pendingDomains: null,
            emailConfirmed: true,
            productNews: false,
        });
    }
    if (path === "/api/projects/summary") return json({ projects: [SITE, EXTENSION] });
    return undefined;
}

// A self-hosted copy with its required settings and nothing else.
export const SELF_HOSTED_SITE: SiteInfo = {
    edition: "self-hosted",
    demo: false,
    address: "https://analytics.example.org",
    organisation: "Example Org",
    terms: null,
    brand: null,
    integrations: { webflow: false, google: false },
};
