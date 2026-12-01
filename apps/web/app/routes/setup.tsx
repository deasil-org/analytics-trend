import { Badge, Panel, Text } from "deasil-components";
import { useLoaderData } from "react-router";
import { CopyButton } from "../components/copy-button.tsx";
import {
    InstallWith,
    SetupGuide,
    isInstall,
    type Install,
} from "../components/install-snippet.tsx";
import type { Platform } from "../lib/platforms.ts";
import { ProjectHeader } from "../components/page-header.tsx";
import { Shell } from "../components/shell.tsx";
import { apiFetch } from "../lib/api.ts";
import { useTrackEvent } from "../lib/page-views.ts";
import { projectHref, type ProjectContext } from "../lib/dashboard.ts";
import { loadProjectContext } from "../lib/dashboard.server.ts";
import { boundsFor, readScope, type Scope } from "../lib/scope.ts";
import { privateMeta } from "../lib/seo.ts";
import "../styles/dashboard-pages.css";
import type { MetaArgs } from "../i18n/react.tsx";
import { metaT, useT } from "../i18n/react.tsx";

export function meta({ matches = [] }: MetaArgs = {}) {
    return privateMeta(metaT(matches, "dashboard").t("sectionSetup"));
}

// `scope` is the range and filters this page was opened with: it does not use
// them, but the menu carries them back to the reports.
// `install`: the website tab open: npm, the script tag or a platform.
// `listed`: which platforms' stores list AnalyticsTrend, for a test to set.
export function SetupView({
    context,
    writeKey,
    scope,
    install = "npm",
    listed,
}: {
    context: ProjectContext;
    writeKey: string;
    scope?: Scope;
    install?: Install;
    listed?: Record<Platform, boolean>;
}) {
    const { project, now } = context;
    const track = useTrackEvent();
    const td = useT("dashboard");
    const tp = useT("projects");
    const tabHref = (each: Install) =>
        each === "npm"
            ? projectHref(project.id, "setup")
            : `${projectHref(project.id, "setup")}?install=${each}`;

    return (
        <Shell context={context} current={{ project, section: "setup", scope }}>
            <ProjectHeader project={project} now={now} title={td("sectionSetup")} />

            <Panel
                heading={tp("writeKey")}
                actions={<Badge>{tp("public")}</Badge>}
                surface="raised"
                className="page-panel"
            >
                <div className="stack">
                    <div className="key-row">
                        <p className="identifier key-value">{writeKey}</p>
                        <CopyButton
                            value={writeKey}
                            label={tp("copyKey")}
                            onCopied={() =>
                                track("install_code_copied", { kind: project.kind, what: "key" })
                            }
                        />
                    </div>
                    <Text muted>
                        {tp.rich(
                            "publicByDesign",
                            {},
                            {
                                settings: (chunks) => (
                                    <a href={projectHref(project.id, "settings")}>{chunks}</a>
                                ),
                            },
                        )}
                    </Text>
                </div>
            </Panel>

            <Panel
                heading={tp("install")}
                actions={
                    <>
                        {project.kind === "web" ? (
                            <InstallWith install={install} tabHref={tabHref} />
                        ) : null}
                    </>
                }
                surface="raised"
                className="page-panel"
            >
                <div>
                    <SetupGuide
                        project={project}
                        writeKey={writeKey}
                        now={now}
                        install={install}
                        tabHref={tabHref}
                        listed={listed}
                    />
                </div>
            </Panel>
        </Shell>
    );
}

export async function loader({
    request,
    params,
}: {
    request: Request;
    params: { projectId?: string };
}) {
    const context = await loadProjectContext(request, params.projectId);
    if (context.demo) throw new Response("Not found", { status: 404 });

    const response = await apiFetch("/api/projects", {}, request);
    if (!response.ok) throw new Error(`Projects responded ${response.status}`);
    const keys = (await response.json()) as { id: string; writeKey: string }[];

    const writeKey = keys.find((row) => row.id === context.project.id)?.writeKey;
    if (!writeKey) throw new Response("No such project", { status: 404 });

    const url = new URL(request.url);
    const asked = url.searchParams.get("install");
    const install: Install = isInstall(asked) ? asked : "npm";
    return {
        context,
        writeKey,
        install,
        scope: readScope(url, boundsFor(context.project, context.now)),
    };
}

export default function SetupRoute() {
    const data = useLoaderData<typeof loader>();
    return <SetupView {...data} />;
}
