import { LinkButton } from "deasil-components";
import { useT } from "../i18n/react.tsx";
import { useLoaderData } from "react-router";
import { Shell } from "../components/shell.tsx";
import { ProjectCard } from "../components/project-card.tsx";
import { PluginUsageStrips } from "../lib/plugins.tsx";
import { atLeast, type AccountContext } from "../lib/dashboard.ts";
import { loadAccountContext } from "../lib/dashboard.server.ts";
import { apiFetch } from "../lib/api.ts";
import { ReportOffer } from "../components/report-offer.tsx";
import { privateMeta } from "../lib/seo.ts";
import "../styles/dashboard-pages.css";

export function meta() {
    return privateMeta("Projects");
}

/**
 * The signed-in home: every project with its health and last week, so the
 * question "is everything working?" is answered before any click, and every
 * project is one click from its numbers.
 */
// reportOffer: the loader found this member's report off and their address
// confirmed.
export function ProjectsView({
    context,
    reportOffer = false,
}: {
    context: AccountContext;
    reportOffer?: boolean;
}) {
    const td = useT("dashboard");
    const tp = useT("projects");
    const { projects, now, me } = context;
    // A reader can open every project but not make one; the API refuses them
    // regardless, so the screen does not offer what would only be refused.
    const canWrite = atLeast(me.account.role, "write");
    const isAdmin = atLeast(me.account.role, "admin");

    return (
        <Shell context={context} page="projects">
            <header className="page-header">
                <div className="page-header-main">
                    <h1>{td("projects")}</h1>
                    <p className="page-header-meta muted">
                        {projects.length === 0
                            ? tp("projectIsOne")
                            : tp("projectsCount", { count: projects.length })}
                    </p>
                </div>
                {/* With no projects, the empty state's button is the one way in:
            the same action twice on one screen reads as two choices. */}
                {canWrite && projects.length > 0 ? (
                    <div className="page-header-actions">
                        <LinkButton href="/projects/new">{td("newProject")}</LinkButton>
                    </div>
                ) : null}
            </header>

            {reportOffer ? <ReportOffer accountId={me.account.id} /> : null}

            {/* A member who is not an Admin sees only the projects on their
                list, so none here may mean none shared yet, not none made. */}
            {projects.length === 0 && !canWrite ? (
                <section className="empty-state">
                    <h2>{tp("noProjectsYet")}</h2>
                    <p>{tp("noProjectsShared")}</p>
                </section>
            ) : projects.length === 0 ? (
                <section className="empty-state">
                    <h2>{tp("createFirst")}</h2>
                    <p>{tp("createFirstLead")}</p>
                    {isAdmin ? null : <p>{tp("noProjectsShared")}</p>}
                    <LinkButton href="/projects/new">{tp("createAProject")}</LinkButton>
                </section>
            ) : (
                <ul className="project-cards">
                    {projects.map((project) => (
                        <ProjectCard key={project.id} project={project} now={now} />
                    ))}
                </ul>
            )}

            {/* With no projects there are no events to count, and the first
          project is the one thing the page asks for. */}
            {projects.length > 0 ? <PluginUsageStrips me={me} /> : null}
        </Shell>
    );
}

export async function loader({ request }: { request: Request }) {
    const context = await loadAccountContext(request);
    const account = context.me.account.id;
    // The offer is an extra, never a reason for the projects page to fail:
    // unread, it is simply left out.
    const notifications = context.me.emailConfirmed
        ? await apiFetch(`/api/accounts/${account}/notifications`, {}, request).catch(() => null)
        : null;
    const reportOffer = notifications?.ok
        ? !((await notifications.json()) as { weeklyReport: boolean }).weeklyReport
        : false;
    return { context, reportOffer };
}

export default function Projects() {
    const data = useLoaderData<typeof loader>();
    return <ProjectsView {...data} />;
}
