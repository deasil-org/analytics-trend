import { redirect } from "react-router";
import { apiFetch, forwardCookies } from "../lib/api.ts";

// Where Google returns someone after signing in for an import. The browser never calls the API itself, so this page hands Google's
// code and state to it, with the session cookie the sign-in's state is in,
// and opens the project's import page: at the property choice, or saying
// Google refused.
export async function loader({ request }: { request: Request }) {
    const url = new URL(request.url);
    const body: Record<string, string> = {};
    for (const name of ["code", "state", "error"]) {
        const value = url.searchParams.get(name);
        if (value) body[name] = value;
    }
    const response = await apiFetch(
        "/api/imports/google/callback",
        {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify(body),
        },
        request,
    );
    const answer = (await response.json().catch(() => ({}))) as {
        projectId?: string;
        importId?: string;
    };
    const headers = forwardCookies(response);
    if (response.ok && answer.projectId && answer.importId) {
        throw redirect(
            `/projects/${answer.projectId}/import?import=${encodeURIComponent(answer.importId)}`,
            { headers },
        );
    }
    throw redirect(
        answer.projectId ? `/projects/${answer.projectId}/import?refused=1` : "/projects",
        { headers },
    );
}
