import { redirect } from "react-router";
import { localeOr, splitLocale } from "../i18n/locales.ts";
import { apiFetch, busy } from "./api.ts";
import type {
    AccountContext,
    AccountRef,
    Me,
    ProjectContext,
    ProjectSummary,
} from "./dashboard.ts";

// Server-only, which the .server suffix enforces: api.ts reads process.env,
// and a browser bundle that pulled it in would fail before hydrating.

// Every signed-in loader needs the same two things, and the same 401 handling:
// a screen that forgot it would show a server error for the ordinary act of
// being logged out.
export async function loadAccountContext(request: Request): Promise<AccountContext> {
    const [meResponse, projectsResponse] = await Promise.all([
        apiFetch("/api/me", {}, request),
        apiFetch("/api/projects/summary", {}, request),
    ]);

    if (meResponse.status === 401 || projectsResponse.status === 401) throw redirect("/login");
    if (!meResponse.ok) throw new Error(`Dashboard API responded ${meResponse.status} for /api/me`);

    // Before the summary's status is judged: with no account it is a 409, and
    // that is this case, not a failure. Someone whose last membership went (they
    // left, were removed, or the account was deleted) still has a login, and
    // nothing here to show them.
    const raw = (await meResponse.json()) as Omit<Me, "account"> & { account: AccountRef | null };
    if (!raw.account) throw redirect("/accounts/new");

    if (!projectsResponse.ok) {
        throw new Error(
            `Dashboard API responded ${projectsResponse.status} for /api/projects/summary`,
        );
    }
    const { projects } = (await projectsResponse.json()) as { projects: ProjectSummary[] };

    return {
        me: {
            userId: raw.userId,
            locale: localeOr(raw.locale),
            email: raw.email,
            isOperator: raw.isOperator,
            account: raw.account,
            accounts: raw.accounts,
            pendingDomains: raw.pendingDomains,
            emailConfirmed: raw.emailConfirmed,
        },
        projects,
        now: new Date().toISOString(),
    };
}

// A project screen for a project this account does not have is a 404, the
// same answer the API gives, rather than a silent fall-back to some other
// project: a shared link that quietly shows different numbers is worse than
// one that plainly fails.
// Who is looking at the demo: nobody in particular. Read-only, so the pages
// offer nothing that changes anything.
const DEMO_ME: Me = {
    userId: "demo",
    locale: "en",
    email: "",
    isOperator: false,
    account: {
        id: "demo",
        name: "AnalyticsTrend demo",
        role: "read",
        isOrganization: false,
        timeZone: "UTC",
        tokensAllowed: false,
    },
    accounts: [],
    pendingDomains: null,
    emailConfirmed: true,
};

/**
 * The demo's context for a project id, or null when the id is not one of the
 * demo's projects. The demo routes read demo projects
 * only, so a real project can never be opened this way.
 *
 * How many demo screens may be loaded is not asked here. The server asks its
 * door before a request reaches any loader (demo-door.server.ts): asked here,
 * a refusal came after three API calls and before a rendered error page, and
 * on 2026-11-13 a crawler's refusals took the site down.
 */
export async function loadDemoContext(projectId: string): Promise<ProjectContext | null> {
    const response = await apiFetch("/api/demo/projects").catch(() => null);
    if (response?.status === 503) throw busy(response);
    if (!response?.ok) return null;
    const { projects } = (await response.json()) as { projects: ProjectSummary[] };
    const project = projects.find((candidate) => candidate.id === projectId);
    if (!project) return null;
    return {
        me: DEMO_ME,
        projects,
        now: new Date().toISOString(),
        project,
        demo: true,
        apiBase: `/api/demo/projects/${project.id}`,
    };
}

export async function loadProjectContext(
    request: Request,
    projectId: string | undefined,
): Promise<ProjectContext> {
    // Under a language prefix, only the demo opens: it is
    // written in its address's language. A real project goes back to its own
    // address, because a signed-in dashboard follows its login, not a URL.
    const url = new URL(request.url);
    const { locale, path } = splitLocale(url.pathname);
    if (locale !== "en") {
        const demo = projectId ? await loadDemoContext(projectId) : null;
        if (demo) return { ...demo, me: { ...demo.me, locale } };
        throw redirect(path + url.search);
    }
    let context: AccountContext;
    try {
        context = await loadAccountContext(request);
    } catch (thrown) {
        // Signed out, or in no account: a demo project still opens, and anything
        // else goes where it went before.
        const demo = projectId ? await loadDemoContext(projectId) : null;
        if (demo) return demo;
        throw thrown;
    }
    const project = context.projects.find((candidate) => candidate.id === projectId);

    if (!project && projectId) {
        const demo = await loadDemoContext(projectId);
        if (demo) return demo;
        // Not in the current account. If it is in another of yours, switch to
        // that account and come back to the same URL, so a link a teammate sent
        // opens the way it did for them. The API answers 404 for a
        // project in none of your accounts.
        const switched = await apiFetch(
            "/api/session/account",
            {
                method: "POST",
                headers: { "content-type": "application/json" },
                body: JSON.stringify({ projectId }),
            },
            request,
        );
        const setCookie = switched.headers.get("set-cookie");
        if (switched.ok && setCookie) {
            const url = new URL(request.url);
            throw redirect(url.pathname + url.search, { headers: { "set-cookie": setCookie } });
        }
    }
    if (!project) throw new Response("No such project", { status: 404 });

    return { ...context, project, apiBase: `/api/projects/${project.id}` };
}
