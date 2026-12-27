import {
    Button,
    FormActions,
    FormMessage,
    LinkButton,
    Radio,
    RadioGroup,
    Text,
    TextField,
} from "deasil-components";
import { Icon } from "deasil-components/icons";
import { AppWindow, Globe, Puzzle, type LucideIcon } from "lucide-react";
import { ItemHeader, ItemPage, RouteForm } from "../components/item-page.tsx";
import { useT, type MetaArgs, metaT } from "../i18n/react.tsx";
import { redirect, useActionData, useLoaderData } from "react-router";
import { Shell } from "../components/shell.tsx";
import { apiFetch } from "../lib/api.ts";
import { atLeast, projectHref, roleLabel, type AccountContext } from "../lib/dashboard.ts";
import { loadAccountContext } from "../lib/dashboard.server.ts";
import { justDoneCookie } from "../lib/just-done.ts";
import { privateMeta } from "../lib/seo.ts";
import "../styles/dashboard-pages.css";
import { pageT } from "../i18n/page-locale.server.ts";

export function meta({ matches = [] }: MetaArgs = {}) {
    return privateMeta(metaT(matches, "dashboard").t("newProject"));
}

// The kinds a project can be, each with what it covers.
const KINDS: {
    value: "web" | "extension" | "app";
    icon: LucideIcon;
    label: "aWebsite" | "anExtension" | "anApp";
    hint: "websiteHint" | "extensionHint" | "appHint";
}[] = [
    { value: "web", icon: Globe, label: "aWebsite", hint: "websiteHint" },
    { value: "extension", icon: Puzzle, label: "anExtension", hint: "extensionHint" },
    { value: "app", icon: AppWindow, label: "anApp", hint: "appHint" },
];

export function NewProjectView({
    context,
    error,
}: {
    context: AccountContext;
    error: string | null;
}) {
    const td = useT("dashboard");
    const tp = useT("projects");
    const tl = useT("links");
    const title = td("newProject");
    return (
        <Shell context={context} page="new-project">
            <ItemPage>
                <ItemHeader
                    back={{ href: "/projects", label: tl("backToProjects") }}
                    title={title}
                    description={tp("onePerProduct")}
                />
                {!atLeast(context.me.account.role, "write") ? (
                    // Said plainly rather than offering a form the API would refuse.
                    <Text>
                        {tp("roleAskAdmin", {
                            account: context.me.account.name,
                            role: roleLabel(context.me.account.role, td),
                        })}
                    </Text>
                ) : (
                    <>
                        {error ? <FormMessage tone="danger" title={error} /> : null}
                        <RouteForm aria-label={title}>
                            <TextField
                                label={tp("projectName")}
                                description={tp("projectNameHint")}
                                name="name"
                                isRequired
                                maxLength={80}
                                autoComplete="off"
                            />

                            {/* Cards rather than a bare list: each kind says what it
                                covers, so the choice is made knowing what follows. */}
                            <div className="kind-choice">
                                <RadioGroup
                                    label={tp("whatMeasuring")}
                                    name="kind"
                                    defaultValue="web"
                                >
                                    {KINDS.map(({ value, icon, label, hint }) => (
                                        <Radio key={value} value={value} description={tp(hint)}>
                                            <span className="kind-choice-label">
                                                <Icon icon={icon} size="sm" />
                                                {tp(label)}
                                            </span>
                                        </Radio>
                                    ))}
                                </RadioGroup>
                            </div>

                            <FormActions>
                                <Button type="submit">{tp("createProject")}</Button>
                                <LinkButton variant="outlined" href="/projects">
                                    {td("cancel")}
                                </LinkButton>
                            </FormActions>
                            <Text size="sm" muted>
                                {tp("nextStep")}
                            </Text>
                        </RouteForm>
                    </>
                )}
            </ItemPage>
        </Shell>
    );
}

export async function loader({ request }: { request: Request }) {
    return { context: await loadAccountContext(request) };
}

export async function action({ request }: { request: Request }) {
    const form = await request.formData();
    const response = await apiFetch(
        "/api/projects",
        {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ name: form.get("name"), kind: form.get("kind") }),
        },
        request,
    );

    if (response.status === 401) throw redirect("/login");
    if (!response.ok) {
        const body = (await response.json().catch(() => ({}))) as { error?: string };
        return { error: body.error ?? (await pageT(request, "projects"))("couldNotCreate") };
    }

    // Straight to setup: the key and the snippet are the only things a new
    // project is good for until its first event arrives.
    const project = (await response.json()) as { id: string };
    // The setup page counts the new project, but only
    // for a kind this knows; the API has already said yes to it.
    const kind = form.get("kind");
    const flag =
        kind === "web" || kind === "extension" || kind === "app"
            ? justDoneCookie(`project_created:${kind}`, process.env.NODE_ENV === "production")
            : null;
    return redirect(
        projectHref(project.id, "setup"),
        flag ? { headers: { "set-cookie": flag } } : undefined,
    );
}

export default function NewProject() {
    const data = useLoaderData<typeof loader>();
    const result = useActionData<typeof action>();
    return <NewProjectView {...data} error={result?.error ?? null} />;
}
