import { redirect } from "react-router";
import { projectHref, type Section } from "../lib/dashboard.ts";
import { loadAccountContext } from "../lib/dashboard.server.ts";

// The dashboard's first URLs were /overview, /events, /retention and /settings,
// with the project in ?project=. Bookmarks and emailed links still point at
// them, so each forwards to the project-scoped address instead of breaking.
export async function loader({ request }: { request: Request }) {
    const url = new URL(request.url);
    const section = url.pathname.replace(/^\//, "").replace(/\/$/, "") as Section;
    const { projects } = await loadAccountContext(request);

    const wanted = url.searchParams.get("project");
    const project = projects.find((candidate) => candidate.id === wanted) ?? projects[0];
    if (!project) return redirect("/projects");

    return redirect(projectHref(project.id, section));
}
