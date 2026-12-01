import { Button, FormMessage, Text } from "deasil-components";
import { useActionData, useLoaderData } from "react-router";
import { apiFetch } from "../lib/api.ts";
import { privateMeta } from "../lib/seo.ts";
import { AuthShell } from "../components/auth-shell.tsx";
import { RouteForm } from "../components/route-form.tsx";
import type { MetaArgs } from "../i18n/react.tsx";
import { metaT, type MessageKey, useT } from "../i18n/react.tsx";

// The link in a weekly report or an alert.
// Opening it changes nothing, since mail scanners open links; the button, or a
// mail app's one-click Unsubscribe, which POSTs here, turns the email off.

export function meta({ matches = [] }: MetaArgs = {}) {
    // The address carries the token; no other site should learn it.
    return [
        ...privateMeta(metaT(matches, "links").t("unsubscribeTitle")),
        { name: "referrer", content: "no-referrer" },
    ];
}

type Kind = "weekly-report" | "no-events" | "spike";
export type UnsubscribeState =
    | { kind: Kind; accountName: string | null; on: boolean }
    | { invalid: true };

// Each email's question and answer, whole, with the account named when there
// is one: its name takes its article differently in each language.
const WORDS: Record<
    Kind,
    {
        stop: MessageKey<"links">;
        stopFor: MessageKey<"links">;
        stopped: MessageKey<"links">;
        stoppedFor: MessageKey<"links">;
    }
> = {
    "weekly-report": {
        stop: "stopWeekly",
        stopFor: "stopWeeklyFor",
        stopped: "stoppedWeekly",
        stoppedFor: "stoppedWeeklyFor",
    },
    "no-events": {
        stop: "stopNoEvents",
        stopFor: "stopNoEventsFor",
        stopped: "stoppedNoEvents",
        stoppedFor: "stoppedNoEventsFor",
    },
    spike: {
        stop: "stopSpike",
        stopFor: "stopSpikeFor",
        stopped: "stoppedSpike",
        stoppedFor: "stoppedSpikeFor",
    },
};

export function UnsubscribeView({ state }: { state: UnsubscribeState }) {
    const tl = useT("links");
    const account = "kind" in state ? state.accountName : null;
    return (
        <AuthShell
            title={tl("unsubscribeTitle")}
            after={
                <p>
                    {tl.rich(
                        "chooseEmails",
                        {},
                        { link: (chunks) => <a href="/account/notifications">{chunks}</a> },
                    )}
                </p>
            }
        >
            {"invalid" in state ? (
                <FormMessage tone="danger" title={tl("unsubscribeInvalid")} />
            ) : state.on ? (
                <RouteForm className="auth-form">
                    <Text muted>
                        {account
                            ? tl(WORDS[state.kind].stopFor, { account })
                            : tl(WORDS[state.kind].stop)}
                    </Text>
                    <input type="hidden" name="intent" value="unsubscribe" />
                    <Button type="submit" size="lg" className="auth-submit">
                        {tl("unsubscribe")}
                    </Button>
                </RouteForm>
            ) : (
                <FormMessage
                    tone="success"
                    title={
                        account
                            ? tl(WORDS[state.kind].stoppedFor, { account })
                            : tl(WORDS[state.kind].stopped)
                    }
                />
            )}
        </AuthShell>
    );
}

async function stateFrom(response: Response): Promise<UnsubscribeState> {
    if (!response.ok) return { invalid: true };
    return (await response.json()) as UnsubscribeState;
}

export async function loader({
    params,
}: {
    params: { token?: string };
}): Promise<UnsubscribeState> {
    return stateFrom(
        await apiFetch(`/api/unsubscribe?token=${encodeURIComponent(params.token ?? "")}`),
    );
}

// Any POST unsubscribes: the page's button sends intent=unsubscribe, and a
// mail app's one-click button sends List-Unsubscribe=One-Click (RFC 8058).
export async function action({
    request,
    params,
}: {
    request: Request;
    params: { token?: string };
}): Promise<UnsubscribeState> {
    await request.text();
    return stateFrom(
        await apiFetch("/api/unsubscribe", {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ token: params.token ?? "" }),
        }),
    );
}

export default function UnsubscribeRoute() {
    const loaded = useLoaderData<typeof loader>();
    const posted = useActionData<typeof action>();
    return <UnsubscribeView state={posted ?? loaded} />;
}
