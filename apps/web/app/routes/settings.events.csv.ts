import { apiFetch } from "../lib/api.ts";
import { loadProjectContext } from "../lib/dashboard.server.ts";

// The raw events download. The API decides who may have
// it (Admins only) and streams the file; this passes the stream and its
// headers through, so the browser downloads from the site it is on.

const RANGES = new Set(["7", "30", "90"]);
const PASSED = ["content-type", "content-disposition", "cache-control"];

export async function loader({
    request,
    params,
}: {
    request: Request;
    params: { projectId?: string };
}) {
    const context = await loadProjectContext(request, params.projectId);
    // The demo has no raw events to give.
    if (context.demo) throw new Response("Not found", { status: 404 });
    const asked = new URL(request.url).searchParams.get("range") ?? "";
    const range = RANGES.has(asked) ? asked : "90";

    const response = await apiFetch(
        `/api/projects/${context.project.id}/export/events.csv?range=${range}`,
        {},
        request,
    );
    if (!response.ok) {
        const body = (await response.json().catch(() => ({}))) as { error?: string };
        return new Response(body.error ?? "That export could not be made.", {
            status: response.status,
            headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store" },
        });
    }
    const headers = new Headers();
    for (const name of PASSED) {
        const value = response.headers.get(name);
        if (value) headers.set(name, value);
    }
    return new Response(response.body, { status: 200, headers });
}
