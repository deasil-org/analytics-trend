import { Button, Checkbox, Panel, Select, Text, TextField } from "deasil-components";
import { RouteForm } from "../components/route-form.tsx";
import { useLocale, useT, type MetaArgs, metaT, createTranslator } from "../i18n/react.tsx";
import { redirect, useActionData, useLoaderData } from "react-router";
import { AllowedOrigins, type Origins } from "../components/allowed-origins.tsx";
import { UninstallPage, type UninstallPageSetting } from "../components/uninstall-page.tsx";
import { StorageSettingPanel, type StorageSetting } from "../components/storage-setting.tsx";
import { CopyButton } from "../components/copy-button.tsx";
import { ProjectHeader } from "../components/page-header.tsx";
import { Shell } from "../components/shell.tsx";
import { apiFetch } from "../lib/api.ts";
import { atLeast, projectHref, type ProjectContext, kindLabel } from "../lib/dashboard.ts";
import { loadProjectContext } from "../lib/dashboard.server.ts";
import { boundsFor, readScope, type Scope } from "../lib/scope.ts";
import { privateMeta } from "../lib/seo.ts";
import { formatDate } from "../lib/dates.ts";
import "../styles/dashboard-pages.css";
import { loadMessages } from "../i18n/messages.server.ts";
import { ImportList, type ImportItem } from "./import.tsx";

export function meta({ matches = [] }: MetaArgs = {}) {
    return privateMeta(metaT(matches, "dashboard").t("sectionSettings"));
}

const RAW_RETENTION_DAYS = 90;

export function SettingsView({
    context,
    writeKey,
    notice,
    scope,
    origins = null,
    uninstallPage = null,
    storage = null,
    imports = null,
}: {
    context: ProjectContext;
    writeKey: string;
    notice: string | null;
    // A website's imported history, for its Admins; null for
    // anyone else, or when it could not be read.
    imports?: ImportItem[] | null;
    // Who may send this project events; null when it could not be read, and
    // the panel is then left out rather than the page failing.
    origins?: Origins | null;
    // An extension's page after an uninstall; null for any other kind, or when
    // it could not be read, and the panel is then left out.
    uninstallPage?: UninstallPageSetting | null;
    // A website's Storage setting; null for any other kind, or when it could
    // not be read, and the panel is then left out.
    storage?: StorageSetting | null;
    // The range and filters this page was opened with: it does not use them,
    // but the menu carries them back to the reports.
    scope?: Scope;
}) {
    const td = useT("dashboard");
    const tp = useT("projects");
    const locale = useLocale();
    const { project, now, me } = context;
    // The key is public and shown to every member; changing it or the project
    // is for the roles the API lets do so.
    const canWrite = atLeast(me.account.role, "write");
    const isAdmin = atLeast(me.account.role, "admin");
    const created = formatDate(project.createdAt, me.account.timeZone, locale);

    return (
        <Shell context={context} current={{ project, section: "settings", scope }}>
            <ProjectHeader project={project} now={now} title={td("sectionSettings")} />

            {notice ? <p role="status">{notice}</p> : null}

            <Panel heading={td("project")} surface="raised" className="page-panel">
                <dl className="details">
                    <div>
                        <dt>{tp("name")}</dt>
                        <dd>
                            {canWrite ? (
                                <RouteForm className="inline-form">
                                    <input type="hidden" name="intent" value="rename" />
                                    <TextField
                                        label={
                                            <span className="visually-hidden">{tp("name")}</span>
                                        }
                                        name="name"
                                        isRequired
                                        maxLength={80}
                                        defaultValue={project.name}
                                        autoComplete="off"
                                    />
                                    <Button type="submit">{tp("rename")}</Button>
                                </RouteForm>
                            ) : (
                                project.name
                            )}
                        </dd>
                    </div>
                    <div>
                        <dt>{tp("kind")}</dt>
                        <dd>{kindLabel(project.kind, td)}</dd>
                    </div>
                    <div>
                        <dt>{tp("created")}</dt>
                        <dd>{created}</dd>
                    </div>
                    <div>
                        <dt>{tp("projectId")}</dt>
                        <dd className="identifier">{project.id}</dd>
                    </div>
                </dl>
            </Panel>

            <Panel heading={tp("writeKey")} surface="raised" className="page-panel">
                <div className="stack">
                    <div className="key-row">
                        <p className="identifier key-value">{writeKey}</p>
                        <CopyButton value={writeKey} label={tp("copyKey")} />
                    </div>

                    {canWrite ? (
                        <RouteForm>
                            <input type="hidden" name="intent" value="rotate" />

                            {/* An explicit confirmation, because rotating silently breaks
                  every copy already installed until each one updates. A single
                  unguarded button is how that happens by accident. */}
                            <Checkbox name="confirm" value="yes" isRequired>
                                {tp("rotateConfirm")}
                            </Checkbox>

                            <Button type="submit" variant="outlined">
                                {tp("rotateKey")}
                            </Button>
                        </RouteForm>
                    ) : (
                        <Text muted>{tp("rotateNeedsWrite")}</Text>
                    )}
                </div>
            </Panel>

            {/* An app accepts requests from anywhere: its write key is its
          credential, so it keeps no list of allowed origins. */}
            {origins && project.kind !== "app" ? (
                <AllowedOrigins
                    origins={origins}
                    canWrite={canWrite}
                    timeZone={me.account.timeZone}
                />
            ) : null}

            {uninstallPage && project.kind === "extension" ? (
                <UninstallPage setting={uninstallPage} canWrite={canWrite} />
            ) : null}

            {storage && project.kind === "web" ? (
                <StorageSettingPanel setting={storage} canWrite={canWrite} />
            ) : null}

            <Panel heading={tp("dataRetention")} surface="raised" className="page-panel">
                <div>
                    <p>{tp("retentionText", { days: RAW_RETENTION_DAYS })}</p>
                </div>
            </Panel>

            {isAdmin && project.kind === "web" && imports ? (
                <Panel heading={tp("importHistory")} surface="raised" className="page-panel">
                    <div className="stack">
                        <p>{tp("importPanelLead")}</p>
                        <ImportList imports={imports} context={context} />
                        <p>
                            <a href={`/projects/${project.id}/import`}>{tp("importHistory")}</a>
                        </p>
                    </div>
                </Panel>
            ) : null}

            {isAdmin ? (
                <Panel heading={tp("exportRaw")} surface="raised" className="page-panel">
                    {/* A GET to a download, for Admins only. */}
                    <form
                        method="get"
                        action={`${projectHref(project.id, "settings")}/events.csv`}
                        className="stack"
                        aria-label={tp("exportRaw")}
                    >
                        <p>{tp("exportLead")}</p>
                        <Select
                            label={tp("days")}
                            name="range"
                            defaultSelectedKey="90"
                            items={[7, 30, 90].map((days) => ({
                                id: String(days),
                                label: td("lastDays", { count: days }),
                            }))}
                        />
                        <div>
                            <Button type="submit">{tp("downloadRaw")}</Button>
                        </div>
                    </form>
                </Panel>
            ) : null}

            {isAdmin ? (
                <Panel heading={tp("deleteProject")} tone="danger" className="page-panel">
                    <div className="stack">
                        <p>{tp("deleteLead", { name: project.name })}</p>

                        <RouteForm>
                            <input type="hidden" name="intent" value="delete" />

                            {/* Typing the name rather than ticking a box: deletion is
                  irreversible and takes the whole history with it, so it should
                  cost more than one misplaced click. */}
                            <TextField
                                label={tp.rich(
                                    "typeToConfirm",
                                    { name: project.name },
                                    {
                                        name: (chunks) => (
                                            <span className="identifier">{chunks}</span>
                                        ),
                                    },
                                )}
                                name="confirmName"
                                isRequired
                                autoComplete="off"
                            />

                            <Button type="submit" variant="outlined" tone="danger">
                                {tp("deleteThis")}
                            </Button>
                        </RouteForm>
                    </div>
                </Panel>
            ) : null}
        </Shell>
    );
}

async function findKey(request: Request, projectId: string): Promise<string | null> {
    const response = await apiFetch("/api/projects", {}, request);
    if (!response.ok) return null;
    const all = (await response.json()) as { id: string; writeKey: string }[];
    return all.find((row) => row.id === projectId)?.writeKey ?? null;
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
    const writeKey = await findKey(request, context.project.id);
    if (!writeKey) throw new Response("No such project", { status: 404 });

    const originsResponse = await apiFetch(
        `/api/projects/${context.project.id}/origins`,
        {},
        request,
    );
    const origins = originsResponse.ok ? ((await originsResponse.json()) as Origins) : null;

    let uninstallPage: UninstallPageSetting | null = null;
    if (context.project.kind === "extension") {
        const response = await apiFetch(
            `/api/projects/${context.project.id}/uninstall-page`,
            {},
            request,
        );
        uninstallPage = response.ok ? ((await response.json()) as UninstallPageSetting) : null;
    }

    let storage: StorageSetting | null = null;
    if (context.project.kind === "web") {
        const response = await apiFetch(`/api/projects/${context.project.id}/storage`, {}, request);
        storage = response.ok ? ((await response.json()) as StorageSetting) : null;
    }

    // A website's imports, for its Admins.
    let imports: ImportItem[] | null = null;
    if (context.project.kind === "web" && atLeast(context.me.account.role, "admin")) {
        const listed = await apiFetch(`/api/projects/${context.project.id}/imports`, {}, request);
        imports = listed.ok ? ((await listed.json()) as { imports: ImportItem[] }).imports : null;
    }

    return {
        context,
        writeKey,
        origins,
        uninstallPage,
        storage,
        imports,
        scope: readScope(new URL(request.url), boundsFor(context.project, context.now)),
    };
}

export async function action({
    request,
    params,
}: {
    request: Request;
    params: { projectId?: string };
}) {
    const form = await request.formData();
    const intent = form.get("intent");
    // The project comes from the URL, already checked against this account by
    // the API on every call below, rather than from a hidden form field.
    const context = await loadProjectContext(request, params.projectId);
    if (context.demo) throw new Response("Not found", { status: 404 });
    const tp = createTranslator(
        context.me.locale,
        loadMessages(context.me.locale, ["projects"]),
        "projects",
    );
    const { project } = context;

    if (intent === "rename") {
        const response = await apiFetch(
            `/api/projects/${project.id}`,
            {
                method: "PATCH",
                headers: { "content-type": "application/json" },
                body: JSON.stringify({ name: form.get("name") }),
            },
            request,
        );
        if (!response.ok) {
            const body = (await response.json().catch(() => ({}))) as { error?: string };
            return { notice: body.error ?? tp("nameNotSaved") };
        }
        const { project: renamed } = (await response.json()) as { project: { name: string } };
        return { notice: tp("renamedTo", { name: renamed.name }) };
    }

    if (intent === "rotate") {
        if (form.get("confirm") !== "yes") return { notice: tp("confirmBeforeRotating") };

        const response = await apiFetch(
            `/api/projects/${project.id}/rotate-key`,
            { method: "POST" },
            request,
        );
        if (!response.ok) return { notice: tp("keyNotRotated") };

        return { notice: tp("keyRotated") };
    }

    if (intent === "save-origins") {
        const allowedOrigins = String(form.get("allowedOrigins") ?? "")
            .split("\n")
            .map((line) => line.trim())
            .filter(Boolean);
        const response = await apiFetch(
            `/api/projects/${project.id}/origins`,
            {
                method: "PUT",
                headers: { "content-type": "application/json" },
                body: JSON.stringify({
                    allowedOrigins,
                    allowAnyFirefoxSafari: form.get("allowAnyFirefoxSafari") === "on",
                }),
            },
            request,
        );
        if (!response.ok) {
            const body = (await response.json().catch(() => ({}))) as { error?: string };
            return { notice: body.error ?? tp("originsNotSaved") };
        }
        return { notice: tp("originsSaved") };
    }

    if (intent === "save-uninstall-page") {
        const page = String(form.get("uninstallPage") ?? "").trim();
        const response = await apiFetch(
            `/api/projects/${project.id}/uninstall-page`,
            {
                method: "PUT",
                headers: { "content-type": "application/json" },
                body: JSON.stringify({ uninstallPage: page === "" ? null : page }),
            },
            request,
        );
        if (!response.ok) {
            const body = (await response.json().catch(() => ({}))) as { error?: string };
            return { notice: body.error ?? tp("uninstallPageNotSaved") };
        }
        return { notice: tp("uninstallPageSaved") };
    }

    if (intent === "save-storage") {
        if (form.get("confirm") !== "yes") return { notice: tp("confirmBeforeStorage") };
        const response = await apiFetch(
            `/api/projects/${project.id}/storage`,
            {
                method: "PUT",
                headers: { "content-type": "application/json" },
                body: JSON.stringify({ storage: form.get("storage") === "on" }),
            },
            request,
        );
        if (!response.ok) {
            const body = (await response.json().catch(() => ({}))) as { error?: string };
            return { notice: body.error ?? tp("storageNotSaved") };
        }
        return { notice: tp("storageSaved") };
    }

    if (intent === "allow-origin") {
        const response = await apiFetch(
            `/api/projects/${project.id}/origins/allow`,
            {
                method: "POST",
                headers: { "content-type": "application/json" },
                body: JSON.stringify({ origin: form.get("origin") }),
            },
            request,
        );
        if (!response.ok) {
            const body = (await response.json().catch(() => ({}))) as { error?: string };
            return { notice: body.error ?? tp("originNotAllowed") };
        }
        return { notice: tp("originAllowed", { origin: String(form.get("origin")) }) };
    }

    if (intent === "delete-import") {
        const importId = String(form.get("importId") ?? "");
        const response = await apiFetch(
            `/api/projects/${project.id}/imports/${encodeURIComponent(importId)}`,
            { method: "DELETE" },
            request,
        );
        return { notice: response.ok ? tp("importDeleted") : tp("importNotDeleted") };
    }

    if (intent === "delete") {
        if (String(form.get("confirmName") ?? "").trim() !== project.name) {
            return { notice: tp("typeExactly", { name: project.name }) };
        }

        const response = await apiFetch(
            `/api/projects/${project.id}`,
            { method: "DELETE" },
            request,
        );
        if (!response.ok) return { notice: tp("notDeleted") };

        return redirect("/projects");
    }

    return { notice: null };
}

export default function SettingsRoute() {
    const data = useLoaderData<typeof loader>();
    const result = useActionData<typeof action>();
    return <SettingsView {...data} notice={result?.notice ?? null} />;
}
