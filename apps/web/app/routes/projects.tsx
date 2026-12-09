import { LinkButton } from "deasil-components";
import { useT } from "../i18n/react.tsx";
import { useLoaderData } from "react-router";
import { Shell } from "../components/shell.tsx";
import { ProjectCard } from "../components/project-card.tsx";
import { UsageStrip } from "../components/usage-strip.tsx";
import { PluginUsageStrips } from "../lib/plugins.tsx";
import { atLeast, roleLabel, type AccountContext } from "../lib/dashboard.ts";
import { loadAccountContext } from "../lib/dashboard.server.ts";
import { apiFetch } from "../lib/api.ts";
import { ReportOffer } from "../components/report-offer.tsx";
import { privateMeta } from "../lib/seo.ts";
import type { AccountUsage } from "../lib/usage.ts";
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
// confirmed. usage: the account's month, for the strip
// at the foot; null when it could not be read, and the strip is left out.
export function ProjectsView({
    context,
    reportOffer = false,
    usage = null,
}: {
    context: AccountContext;
    reportOffer?: boolean;
    usage?: AccountUsage | null;
}) {
    const td = useT("dashboard");
    const tp = useT("projects");
    const { projects, now, me } = context;
    // A reader can open every project but not make one; the API refuses them
    // regardless, so the screen does not offer what would only be refused.
    const canWrite = atLeast(me.account.role, "write");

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

            {projects.length === 0 && !canWrite ? (
                <section className="empty-state">
                    <h2>{tp("noProjectsYet")}</h2>
                    <p>
                        {tp("roleCannotCreate", {
                            account: me.account.name,
                            role: roleLabel(me.account.role, td),
                        })}
                    </p>
                </section>
            ) : projects.length === 0 ? (
                <section className="empty-state">
                    <h2>{tp("createFirst")}</h2>
                    <p>{tp("createFirstLead")}</p>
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
            {usage && projects.length > 0 ? <UsageStrip usage={usage} /> : null}
            {projects.length > 0 ? <PluginUsageStrips me={me} /> : null}
        </Shell>
    );
}

export async function loader({ request }: { request: Request }) {
    const context = await loadAccountContext(request);
    const account = context.me.account.id;
    // The offer and the usage strip are extras, never a reason for the projects
    // page to fail: either one unread is simply left out.
    const [notifications, month] = await Promise.all([
        context.me.emailConfirmed
            ? apiFetch(`/api/accounts/${account}/notifications`, {}, request).catch(() => null)
            : null,
        apiFetch(`/api/accounts/${account}/usage`, {}, request).catch(() => null),
    ]);
    const reportOffer = notifications?.ok
        ? !((await notifications.json()) as { weeklyReport: boolean }).weeklyReport
        : false;
    const usage = month?.ok
        ? ((await month.json().catch(() => null)) as AccountUsage | null)
        : null;
    return { context, reportOffer, usage };
}

export default function Projects() {
    const data = useLoaderData<typeof loader>();
    return <ProjectsView {...data} />;
}
