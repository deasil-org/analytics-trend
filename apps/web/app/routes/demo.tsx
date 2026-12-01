import { redirect } from "react-router";
import { demoOnly } from "../lib/site-guards.server.ts";
import { localizePath } from "../i18n/locales.ts";
import { requestLocale } from "../i18n/messages.server.ts";
import { apiFetch, busy } from "../lib/api.ts";

// analyticstrend.com/demo: the live demo's website, made-up data on the real
// dashboard. Its pages are the project pages themselves,
// which open demo projects for anyone.
export async function loader({ request }: { request: Request }) {
    await demoOnly();
    const response = await apiFetch("/api/demo/projects").catch(() => null);
    // Busy, failing or not answering: the demo is there and cannot be shown
    // just now. "Not found" is for an API that answers and has no demo: said of
    // a busy one, it tells a person the demo is gone and a search engine to
    // forget it.
    if (!response || response.status >= 500) throw busy(response);
    const projects = response?.ok
        ? ((await response.json()) as { projects: { id: string; kind: string }[] }).projects
        : [];
    const first = projects.find((project) => project.kind === "web") ?? projects[0];
    if (!first) throw new Response("Not found", { status: 404 });
    // In the language the demo was asked for.
    return redirect(localizePath(`/projects/${first.id}`, requestLocale(request)));
}
