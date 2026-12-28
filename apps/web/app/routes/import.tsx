import { Button, Checkbox, FormMessage, Panel, Select, Text, TextField } from "deasil-components";
import { useEffect } from "react";
import {
    Form,
    redirect,
    useActionData,
    useLoaderData,
    useNavigate,
    useRevalidator,
} from "react-router";
import { BackLink } from "../components/item-page.tsx";
import { useLocale, useT, metaT, createTranslator, type MetaArgs } from "../i18n/react.tsx";
import { loadMessages } from "../i18n/messages.server.ts";
import { ProjectHeader } from "../components/page-header.tsx";
import { Shell } from "../components/shell.tsx";
import { apiFetch, forwardCookies } from "../lib/api.ts";
import { atLeast, projectHref, type ProjectContext } from "../lib/dashboard.ts";
import { loadProjectContext } from "../lib/dashboard.server.ts";
import { formatDay } from "../lib/dates.ts";
import { formatPercent } from "../i18n/format.ts";
import { privateMeta } from "../lib/seo.ts";
import "../styles/dashboard-pages.css";

// Importing history: an Admin of a website project picks
// Google Analytics, Plausible or Fathom, chooses what to import and starts
// it, and watches it run. The page says first what comes in and how its
// numbers read. Every call goes through the API, which checks the role again.

export function meta({ matches = [] }: MetaArgs = {}) {
    return privateMeta(metaT(matches, "projects").t("importHistory"));
}

export type ImportSource = "ga4" | "plausible" | "fathom";
export type ImportItem = {
    id: string;
    source: ImportSource;
    status: "queued" | "running" | "done" | "failed";
    label: string | null;
    hostname: string | null;
    from: string | null;
    to: string | null;
    progress: number;
    error: string | null;
    withheld: boolean;
    // Fathom cut a day at its 1,000 rows, so its smallest values are missing.
    truncated: boolean;
    createdAt: string;
};
export type Connecting =
    | {
          id: string;
          source: "ga4";
          properties: { id: string; name: string; account: string }[];
          property?: string;
          hostnames?: string[];
      }
    | { id: string; source: "fathom"; sites: { id: string; name: string }[] };
export type Outcome = {
    notice?: string;
    error?: string;
    overlap?: { source: ImportSource; replay: Record<string, string> };
    connecting?: Connecting;
};

const SOURCE_KEY = {
    ga4: "importSourceGa4",
    plausible: "importSourcePlausible",
    fathom: "importSourceFathom",
} as const;
const POLL_MS = 5000;
// The API's limit on a Plausible export.
const PLAUSIBLE_MAX_UPLOAD = 50 * 1024 * 1024;

function FirstDay({ id }: { id: string }) {
    const tp = useT("projects");
    return (
        <div>
            <label htmlFor={id}>{tp("importFirstDay")}</label>
            <input id={id} name="firstDay" type="date" aria-describedby={`${id}-hint`} />
            <p className="muted" id={`${id}-hint`}>
                {tp("importFirstDayHint")}
            </p>
        </div>
    );
}

export function ImportList({
    imports,
    context,
}: {
    imports: ImportItem[];
    context: ProjectContext;
}) {
    const tp = useT("projects");
    const locale = useLocale();
    const day = (iso: string) => formatDay(iso, locale);
    if (imports.length === 0) return <Text muted>{tp("importNone")}</Text>;
    return (
        <ul className="import-list">
            {imports.map((item) => (
                <li key={item.id}>
                    <div>
                        <strong>{tp(SOURCE_KEY[item.source])}</strong>
                        {item.label ? <> · {item.label}</> : null}
                        {item.from && item.to ? (
                            <> · {tp("importDays", { from: day(item.from), to: day(item.to) })}</>
                        ) : null}
                        {" · "}
                        <span>
                            {item.status === "running"
                                ? tp("importRunning", {
                                      percent: formatPercent(locale, item.progress / 100),
                                  })
                                : item.status === "queued"
                                  ? tp("importQueued")
                                  : item.status === "done"
                                    ? tp("importDone")
                                    : tp("importFailed")}
                        </span>
                        {item.withheld ? <Text muted>{tp("importWithheld")}</Text> : null}
                        {item.truncated ? (
                            <Text muted>{tp("importTruncated", { rows: 1000 })}</Text>
                        ) : null}
                    </div>
                    {atLeast(context.me.account.role, "admin") ? (
                        <Form method="post" action={projectHref(context.project.id, "settings")}>
                            <input type="hidden" name="intent" value="delete-import" />
                            <input type="hidden" name="importId" value={item.id} />
                            <Button
                                type="submit"
                                aria-label={tp("importDeleteNamed", {
                                    source: tp(SOURCE_KEY[item.source]),
                                })}
                                variant="outlined"
                                size="sm"
                            >
                                {tp("importDelete")}
                            </Button>
                        </Form>
                    ) : null}
                </li>
            ))}
        </ul>
    );
}

export function ImportView({
    context,
    imports,
    google,
    connecting,
    outcome,
}: {
    context: ProjectContext;
    imports: ImportItem[];
    google: boolean;
    connecting: Connecting | null;
    outcome: Outcome | null;
}) {
    const tp = useT("projects");
    const navigate = useNavigate();
    const { project, now } = context;
    const chosen = outcome?.connecting ?? connecting;

    return (
        <Shell context={context} current={{ project, section: "settings" }}>
            <ProjectHeader project={project} now={now} title={tp("importHistory")} />
            <BackLink href={projectHref(project.id, "settings")} label={tp("importBack")} />

            {outcome?.notice ? <FormMessage tone="success" title={outcome.notice} /> : null}
            {outcome?.error ? <FormMessage tone="danger" title={outcome.error} /> : null}
            {outcome?.overlap ? (
                <Form method="post" className="panel page-panel panel-body stack" role="alert">
                    <p>{tp("importOverlap", { source: tp(SOURCE_KEY[outcome.overlap.source]) })}</p>
                    {Object.entries(outcome.overlap.replay).map(([name, value]) => (
                        <input key={name} type="hidden" name={name} value={value} />
                    ))}
                    <input type="hidden" name="replace" value="true" />
                    <div>
                        <Button type="submit" variant="outlined" tone="danger">
                            {tp("importReplace")}
                        </Button>
                    </div>
                </Form>
            ) : null}

            <Panel heading={tp("importHistory")} surface="raised" className="page-panel">
                <div>
                    <ImportList imports={imports} context={context} />
                </div>
            </Panel>

            <Panel heading={tp("importWhatTitle")} surface="raised" className="page-panel">
                <div className="stack">
                    <p>{tp("importCarries")}</p>
                    <p>{tp("importNotCarried")}</p>
                    <p>{tp("importNumbers")}</p>
                    <p>{tp("importStops")}</p>
                    <p>{tp("importFree")}</p>
                </div>
            </Panel>

            <Panel heading={tp("importSourceGa4")} surface="raised" className="page-panel">
                <div className="stack">
                    <p>{tp("importGoogleLead")}</p>
                    {chosen?.source === "ga4" ? (
                        <>
                            {/* Choosing a property opens it, as the address says which. */}
                            <Select
                                label={tp("importProperty")}
                                placeholder={tp("importChoose")}
                                selectedKey={chosen.property ?? null}
                                onSelectionChange={(key) =>
                                    void navigate(
                                        `?${new URLSearchParams({ import: chosen.id, property: String(key) })}`,
                                    )
                                }
                                items={chosen.properties.map((property) => ({
                                    id: property.id,
                                    label: property.account
                                        ? `${property.account} · ${property.name}`
                                        : property.name,
                                }))}
                            />
                            {chosen.property ? (
                                <Form method="post" className="stack">
                                    <input type="hidden" name="intent" value="start" />
                                    <input type="hidden" name="importId" value={chosen.id} />
                                    <input
                                        type="hidden"
                                        name="propertyId"
                                        value={chosen.property}
                                    />
                                    {chosen.hostnames && chosen.hostnames.length > 1 ? (
                                        <Select
                                            label={tp("importHostname")}
                                            description={tp("importHostnameLead")}
                                            name="hostname"
                                            isRequired
                                            defaultSelectedKey={chosen.hostnames[0]}
                                            items={chosen.hostnames.map((hostname) => ({
                                                id: hostname,
                                                label: hostname,
                                            }))}
                                        />
                                    ) : null}
                                    <FirstDay id="ga4-first-day" />
                                    <div>
                                        <Button type="submit">{tp("importStart")}</Button>
                                    </div>
                                </Form>
                            ) : null}
                        </>
                    ) : google ? (
                        <Form method="post">
                            <input type="hidden" name="intent" value="google" />
                            <Button type="submit">{tp("importGoogleButton")}</Button>
                        </Form>
                    ) : (
                        <Text muted>{tp("importGoogleOff")}</Text>
                    )}
                </div>
            </Panel>

            <Panel heading={tp("importSourcePlausible")} surface="raised" className="page-panel">
                <Form method="post" encType="multipart/form-data" className="stack">
                    <p>{tp("importPlausibleLead")}</p>
                    <input type="hidden" name="intent" value="plausible" />
                    <div>
                        <label htmlFor="plausible-file">{tp("importFile")}</label>
                        <input
                            id="plausible-file"
                            name="file"
                            type="file"
                            accept=".zip,application/zip"
                            required
                        />
                    </div>
                    <FirstDay id="plausible-first-day" />
                    <div>
                        <Checkbox name="replace" value="true">
                            {tp("importReplaceUpload")}
                        </Checkbox>
                    </div>
                    <div>
                        <Button type="submit">{tp("importUpload")}</Button>
                    </div>
                </Form>
            </Panel>

            <Panel heading={tp("importSourceFathom")} surface="raised" className="page-panel">
                <div className="stack">
                    <p>{tp("importFathomLead")}</p>
                    {chosen?.source === "fathom" ? (
                        <Form method="post" className="stack">
                            <input type="hidden" name="intent" value="start" />
                            <input type="hidden" name="importId" value={chosen.id} />
                            <Select
                                label={tp("importSite")}
                                name="siteId"
                                isRequired
                                items={chosen.sites.map((site) => ({
                                    id: site.id,
                                    label: site.name,
                                }))}
                            />
                            <FirstDay id="fathom-first-day" />
                            <div>
                                <Button type="submit">{tp("importStart")}</Button>
                            </div>
                        </Form>
                    ) : (
                        <Form method="post" className="stack">
                            <input type="hidden" name="intent" value="fathom" />
                            <TextField
                                label={tp("importToken")}
                                name="token"
                                type="password"
                                autoComplete="off"
                                isRequired
                            />
                            <div>
                                <Button type="submit">{tp("importConnect")}</Button>
                            </div>
                        </Form>
                    )}
                </div>
            </Panel>
        </Shell>
    );
}

async function errorOf(response: Response): Promise<string> {
    const body = (await response.json().catch(() => ({}))) as { error?: string };
    return body.error ?? response.statusText;
}

export async function loader({
    request,
    params,
}: {
    request: Request;
    params: { projectId?: string };
}) {
    const context = await loadProjectContext(request, params.projectId);
    if (
        context.demo ||
        context.project.kind !== "web" ||
        !atLeast(context.me.account.role, "admin")
    ) {
        throw redirect(projectHref(context.project.id, "settings"));
    }
    const id = context.project.id;
    const url = new URL(request.url);
    const tp = createTranslator(
        context.me.locale,
        loadMessages(context.me.locale, ["projects"]),
        "projects",
    );

    const listed = await apiFetch(`/api/projects/${id}/imports`, {}, request);
    const { imports, google } = listed.ok
        ? ((await listed.json()) as { imports: ImportItem[]; google: boolean })
        : { imports: [], google: false };

    // Back from Google: what the sign-in can read, and the sites of the
    // property chosen.
    let connecting: Connecting | null = null;
    const importId = url.searchParams.get("import");
    if (importId) {
        const properties = await apiFetch(
            `/api/projects/${id}/imports/${importId}/properties`,
            {},
            request,
        );
        if (properties.ok) {
            const property = url.searchParams.get("property") ?? undefined;
            let hostnames: string[] | undefined;
            if (property) {
                const found = await apiFetch(
                    `/api/projects/${id}/imports/${importId}/hostnames?property=${encodeURIComponent(property)}`,
                    {},
                    request,
                );
                hostnames = found.ok
                    ? ((await found.json()) as { hostnames: string[] }).hostnames
                    : undefined;
            }
            connecting = {
                id: importId,
                source: "ga4",
                ...((await properties.json()) as {
                    properties: { id: string; name: string; account: string }[];
                }),
                property,
                hostnames,
            };
        }
    }
    const notice = url.searchParams.has("started") ? tp("importStarted") : undefined;
    const error = url.searchParams.has("refused") ? tp("importGoogleRefused") : undefined;
    return {
        context,
        imports,
        google,
        connecting,
        outcome: notice || error ? { notice, error } : null,
    };
}

export async function action({
    request,
    params,
}: {
    request: Request;
    params: { projectId?: string };
}) {
    const context = await loadProjectContext(request, params.projectId);
    if (context.demo) throw new Response("Not found", { status: 404 });
    const id = context.project.id;
    const form = await request.formData();
    const intent = form.get("intent");
    const field = (name: string) => {
        const value = form.get(name);
        return typeof value === "string" && value !== "" ? value : undefined;
    };
    const started = () => redirect(`/projects/${id}/import?started=1`);

    if (intent === "google") {
        const response = await apiFetch(
            `/api/projects/${id}/imports/google`,
            { method: "POST", headers: { "content-type": "application/json" }, body: "{}" },
            request,
        );
        if (!response.ok) return { error: await errorOf(response) } satisfies Outcome;
        const { url } = (await response.json()) as { url: string };
        // The sign-in's state is in the session cookie the API just set.
        return redirect(url, { headers: forwardCookies(response) });
    }

    if (intent === "fathom") {
        const response = await apiFetch(
            `/api/projects/${id}/imports/fathom`,
            {
                method: "POST",
                headers: { "content-type": "application/json" },
                body: JSON.stringify({ token: field("token") ?? "" }),
            },
            request,
        );
        if (!response.ok) return { error: await errorOf(response) } satisfies Outcome;
        const body = (await response.json()) as {
            id: string;
            sites: { id: string; name: string }[];
        };
        return {
            connecting: { id: body.id, source: "fathom", sites: body.sites },
        } satisfies Outcome;
    }

    if (intent === "start") {
        const importId = field("importId") ?? "";
        const chosen = {
            propertyId: field("propertyId"),
            hostname: field("hostname"),
            siteId: field("siteId"),
            firstDay: field("firstDay"),
        };
        const replace = field("replace") === "true";
        const response = await apiFetch(
            `/api/projects/${id}/imports/${encodeURIComponent(importId)}/start`,
            {
                method: "POST",
                headers: { "content-type": "application/json" },
                body: JSON.stringify({
                    ...Object.fromEntries(
                        Object.entries(chosen).filter(([, value]) => value !== undefined),
                    ),
                    ...(replace ? { replace: true } : {}),
                }),
            },
            request,
        );
        if (response.status === 409) {
            const body = (await response.json().catch(() => ({}))) as {
                error?: string;
                overlaps?: { source: ImportSource };
            };
            if (body.overlaps) {
                const replay: Record<string, string> = { intent: "start", importId };
                for (const [name, value] of Object.entries(chosen))
                    if (value !== undefined) replay[name] = value;
                return { overlap: { source: body.overlaps.source, replay } } satisfies Outcome;
            }
            return { error: body.error ?? response.statusText } satisfies Outcome;
        }
        if (!response.ok) return { error: await errorOf(response) } satisfies Outcome;
        return started();
    }

    if (intent === "plausible") {
        const file = form.get("file");
        // By its shape: the File a request gives back is not always this realm's.
        if (
            typeof file !== "object" ||
            file === null ||
            typeof (file as Blob).arrayBuffer !== "function"
        )
            return { error: "" } satisfies Outcome;
        // The API's own limit, said before the file is read into memory and sent.
        if ((file as Blob).size > PLAUSIBLE_MAX_UPLOAD) {
            const tp = createTranslator(
                context.me.locale,
                loadMessages(context.me.locale, ["projects"]),
                "projects",
            );
            return { error: tp("importTooLarge") } satisfies Outcome;
        }
        const query = new URLSearchParams();
        if (field("firstDay")) query.set("firstDay", field("firstDay")!);
        if (field("replace") === "true") query.set("replace", "true");
        const search = query.size > 0 ? `?${query}` : "";
        const response = await apiFetch(
            `/api/projects/${id}/imports/plausible${search}`,
            {
                method: "POST",
                headers: { "content-type": "application/zip" },
                body: new Uint8Array(await (file as Blob).arrayBuffer()),
            },
            request,
        );
        if (response.status === 409) {
            const body = (await response.json().catch(() => ({}))) as { error?: string };
            return { error: body.error ?? response.statusText } satisfies Outcome;
        }
        if (!response.ok) return { error: await errorOf(response) } satisfies Outcome;
        return started();
    }

    return null;
}

export default function ImportRoute() {
    const data = useLoaderData<typeof loader>();
    const result = useActionData<typeof action>();
    const revalidator = useRevalidator();
    const busy = data.imports.some((item) => item.status === "queued" || item.status === "running");

    // A running import's progress, refreshed while the page is watched.
    useEffect(() => {
        if (!busy) return;
        const timer = setInterval(() => {
            if (document.visibilityState === "visible" && revalidator.state === "idle")
                void revalidator.revalidate();
        }, POLL_MS);
        return () => clearInterval(timer);
    }, [busy, revalidator]);

    return <ImportView {...data} outcome={(result as Outcome | null) ?? data.outcome} />;
}
