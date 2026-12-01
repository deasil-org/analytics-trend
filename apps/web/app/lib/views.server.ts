import type { Breakdown } from "../components/report.tsx";
import { apiFetch, ensureOk } from "./api.ts";
import { loadProjectContext } from "./dashboard.server.ts";
import { chosenGoal, goalQuery, readGoalChart } from "./goals.ts";
import { loadGoals } from "./goals.server.ts";
import { apiQuery, boundsFor, readScope } from "./scope.ts";
import { readView, WORDS, type PageCounts, type ViewSubject } from "./views.ts";

/**
 * The loader for a website's pages or an app's screens. Only a website has
 * pages and only an app has screens, so for anything else the report does not
 * exist: the same answer as a project that is not yours.
 */
export async function viewsLoader(
    subject: ViewSubject,
    request: Request,
    projectId: string | undefined,
) {
    const context = await loadProjectContext(request, projectId);
    if (context.project.kind !== (subject === "pages" ? "web" : "app"))
        throw new Response("No such project", { status: 404 });

    const url = new URL(request.url);
    const bounds = boundsFor(context.project, context.now);
    const scope = readScope(url, bounds);
    const view = readView(url, subject);

    if (view === "entry") {
        const goals = await loadGoals(context, request);
        const goal = chosenGoal(url, goals);
        const response = await apiFetch(
            `${context.apiBase}/breakdown?dimension=entry&${apiQuery(scope)}${goalQuery(goal)}`,
            {},
            request,
        );
        ensureOk(WORDS[subject].title, response);
        return {
            context,
            scope,
            bounds,
            subject,
            view,
            breakdown: (await response.json()) as Breakdown,
            goals,
            goal,
            goalChart: readGoalChart(url),
        } as const;
    }
    const response = await apiFetch(
        `${context.apiBase}/${subject}?${apiQuery(scope)}`,
        {},
        request,
    );
    ensureOk(WORDS[subject].title, response);
    return {
        context,
        scope,
        bounds,
        subject,
        view,
        pages: (await response.json()) as PageCounts,
    } as const;
}
