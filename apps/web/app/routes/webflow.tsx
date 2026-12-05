import { Button, Checkbox, FormMessage, LinkButton, Text, TextField } from "deasil-components";
import {
    data,
    redirect,
    useActionData,
    useLoaderData,
    type ShouldRevalidateFunctionArgs,
} from "react-router";
import { AuthShell } from "../components/auth-shell.tsx";
import { RouteForm } from "../components/route-form.tsx";
import { localizePath } from "../i18n/locales.ts";
import { loadMessages, requestLocale } from "../i18n/messages.server.ts";
import { metaT, useLocale, useLocalePath, useT, type MetaArgs } from "../i18n/react.tsx";
import { apiFetch, forwardCookies } from "../lib/api.ts";
import { docsUrl, privateMeta } from "../lib/seo.ts";

// Where Webflow sends someone who allowed our app on their site. No AnalyticsTrend sign-in: the API holds the
// connection in this browser's session, they paste their website's write key,
// and the script goes on every page. The page acts on the site for an hour;
// changing or removing the script later means opening the app from Webflow
// again (privacy promise 1.17).

export function meta({ matches = [] }: MetaArgs = {}) {
    return privateMeta(metaT(matches, "projects").t("webflowPageTitle"));
}

// Every refusal the API's Webflow routes answer with (apps/api webflow/routes.ts).
export const WEBFLOW_CODES = [
    "webflowOff",
    "webflowRefused",
    "webflowOneSite",
    "webflowExpired",
    "webflowBadKey",
    "webflowNotWebsite",
    "webflowNoProject",
    "webflowFailed",
    "webflowRate",
] as const;
export type WebflowCode = (typeof WEBFLOW_CODES)[number];

const isCode = (value: unknown): value is WebflowCode =>
    (WEBFLOW_CODES as readonly unknown[]).includes(value);

export type WebflowState =
    // linkEvents: the installed script counts link clicks and downloads.
    | {
          view: "connected";
          site: string;
          installedKey: string | null;
          linkEvents: boolean;
          change: boolean;
      }
    | { view: "refused"; code: WebflowCode };

/** The refusal an API answer carries, or a plain failure. */
async function refusalOf(response: Response): Promise<WebflowCode> {
    const body = (await response.json().catch(() => ({}))) as { code?: unknown };
    return isCode(body.code) ? body.code : "webflowFailed";
}

export function WebflowPage({
    state,
    done,
    refusal,
}: {
    state: WebflowState;
    /** What the last submission did, once it worked. */
    done: "added" | "removed" | null;
    /** Why the last submission was refused. */
    refusal: WebflowCode | null;
}) {
    const tp = useT("projects");
    const locale = useLocale();
    const localePath = useLocalePath();
    // A connection that lapsed while the form was open is the same as one gone.
    const shown: WebflowState =
        refusal === "webflowExpired" ? { view: "refused", code: "webflowExpired" } : state;

    // Every view: where the guide is, and that Webflow lets custom code run only on a paid plan.
    const after = (
        <>
            <Text size="sm" muted>
                {tp("webflowPaidPlan")}
            </Text>
            <a href={docsUrl("guide/install-webflow", locale)}>
                {tp("platformGuide", { platform: "Webflow" })}
            </a>
        </>
    );
    const alert = refusal ? <FormMessage tone="danger" title={tp(`${refusal}Refusal`)} /> : null;

    if (done) {
        return (
            <AuthShell
                title={tp(done === "added" ? "webflowDoneTitle" : "webflowRemovedTitle")}
                after={after}
            >
                <Text muted>{tp(done === "added" ? "webflowDoneLead" : "webflowRemovedLead")}</Text>
            </AuthShell>
        );
    }

    if (shown.view === "refused") {
        const title =
            shown.code === "webflowExpired"
                ? "webflowExpiredTitle"
                : shown.code === "webflowOff"
                  ? "webflowOffTitle"
                  : "webflowRefusedTitle";
        return (
            <AuthShell title={tp(title)} after={after}>
                <Text muted>{tp(`${shown.code}Refusal`)}</Text>
                {shown.code === "webflowExpired" ? (
                    <Text muted>{tp("webflowExpiredLead")}</Text>
                ) : null}
            </AuthShell>
        );
    }

    if (shown.installedKey && !shown.change) {
        return (
            <AuthShell title={tp("webflowInstalledTitle", { site: shown.site })} after={after}>
                <Text muted>
                    {tp.rich(
                        "webflowInstalledWith",
                        { key: shown.installedKey },
                        { code: (chunks) => <code>{chunks}</code> },
                    )}
                </Text>
                {shown.linkEvents ? <Text muted>{tp("webflowInstalledLinks")}</Text> : null}
                {alert}
                <div className="auth-form">
                    <LinkButton className="auth-submit" href={`${localePath("/webflow")}?change=1`}>
                        {tp("webflowChange")}
                    </LinkButton>
                    <RouteForm>
                        <input type="hidden" name="intent" value="remove" />
                        <Button type="submit" variant="outlined" className="auth-submit">
                            {tp("webflowRemove")}
                        </Button>
                    </RouteForm>
                </div>
            </AuthShell>
        );
    }

    return (
        <AuthShell title={tp("webflowAddTitle", { site: shown.site })} after={after}>
            <Text muted>{tp("webflowPasteLead")}</Text>
            {alert}
            <RouteForm className="auth-form">
                <input type="hidden" name="intent" value="install" />
                <TextField
                    label={tp("webflowKeyLabel")}
                    name="writeKey"
                    isRequired
                    autoComplete="off"
                    spellCheck="false"
                    defaultValue={shown.installedKey ?? ""}
                />
                <Checkbox name="linkEvents" value="true" defaultSelected={shown.linkEvents}>
                    {tp("webflowLinkEvents")}
                </Checkbox>
                <Button type="submit" size="lg" className="auth-submit">
                    {tp("webflowAdd")}
                </Button>
            </RouteForm>
        </AuthShell>
    );
}

// /webflow is a localized page, so the root loader gives it only the "common"
// strings: the page's own come with its state.
export async function loader({ request }: { request: Request }) {
    const state = await readState();
    return { ...state, messages: loadMessages(requestLocale(request), ["projects"]) };

    async function readState(): Promise<WebflowState> {
        const url = new URL(request.url);
        const here = localizePath("/webflow", requestLocale(request));

        // Webflow's answer to the consent: handed to the API, then the code leaves
        // the address so a reload or a shared link never sends it again.
        if (url.searchParams.has("code") || url.searchParams.has("error")) {
            const body: Record<string, string> = {};
            for (const name of ["code", "error"]) {
                const value = url.searchParams.get(name);
                if (value) body[name] = value;
            }
            const response = await apiFetch(
                "/api/webflow/callback",
                {
                    method: "POST",
                    headers: { "content-type": "application/json" },
                    body: JSON.stringify(body),
                },
                request,
            );
            const headers = forwardCookies(response);
            if (response.ok) throw redirect(here, { headers });
            throw redirect(
                `${here}?${new URLSearchParams({ refused: await refusalOf(response) })}`,
                { headers },
            );
        }

        const refused = url.searchParams.get("refused");
        if (isCode(refused)) return { view: "refused", code: refused };

        const response = await apiFetch("/api/webflow/connection", {}, request);
        if (!response.ok) return { view: "refused", code: await refusalOf(response) };
        const connection = (await response.json()) as {
            site: { name: string };
            installedKey: string | null;
            linkEvents?: boolean;
        };
        return {
            view: "connected",
            site: connection.site.name,
            installedKey: connection.installedKey,
            linkEvents: connection.linkEvents === true,
            change: url.searchParams.has("change"),
        };
    }
}

export async function action({ request }: { request: Request }) {
    const form = await request.formData();
    const remove = form.get("intent") === "remove";
    const response = remove
        ? await apiFetch("/api/webflow/connection/remove", { method: "POST" }, request)
        : await apiFetch(
              "/api/webflow/connection/install",
              {
                  method: "POST",
                  headers: { "content-type": "application/json" },
                  body: JSON.stringify({
                      writeKey: String(form.get("writeKey") ?? ""),
                      linkEvents: form.get("linkEvents") === "true",
                  }),
              },
              request,
          );
    const headers = forwardCookies(response);
    if (response.ok)
        return data({ done: remove ? ("removed" as const) : ("added" as const) }, { headers });
    return data({ code: await refusalOf(response) }, { headers });
}

// Once the script is added or removed the page shows what it did; asking
// again could show another state under that answer.
export function shouldRevalidate({
    actionResult,
    defaultShouldRevalidate,
}: ShouldRevalidateFunctionArgs) {
    if (actionResult && typeof actionResult === "object" && "done" in actionResult) return false;
    return defaultShouldRevalidate;
}

export default function Webflow() {
    const state = useLoaderData<typeof loader>();
    const result = useActionData<typeof action>();
    return (
        <WebflowPage
            state={state}
            done={result && "done" in result ? result.done : null}
            refusal={result && "code" in result ? result.code : null}
        />
    );
}
