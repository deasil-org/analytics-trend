import {
    AlertDialog,
    Button,
    Menu,
    MenuItem,
    MenuSeparator,
    Table,
    Text,
    type TableColumn,
} from "deasil-components";
import { Icon } from "deasil-components/icons";
import { ChevronDown, KeyRound, MailCheck, RotateCcw, Trash2 } from "lucide-react";
import { useState } from "react";
import { redirect, useActionData, useLoaderData, useSubmit } from "react-router";
import { OperatorPage, type OperatorNotice } from "../components/operator-page.tsx";
import {
    emailStateText,
    historyOutcomeText,
    kindText,
    type HistoryRow,
    type LoginRow,
} from "../lib/admin-email.ts";
import { operatorJson } from "../lib/admin.server.ts";
import { apiFetch } from "../lib/api.ts";
import type { AccountContext } from "../lib/dashboard.ts";
import { loadAccountContext } from "../lib/dashboard.server.ts";
import { formatDateTime } from "../lib/dates.ts";
import { privateMeta } from "../lib/seo.ts";
import { twoFactorLabel } from "../lib/two-factor.ts";
import { addressText, sendByHand, useSendByHand } from "./admin.tsx";

export function meta() {
    return privateMeta("Login · Operator");
}

// One login and every email recorded for it.
// What an operator can do to it is in one menu by its name; the two changes
// that cannot be taken back ask first.

const HISTORY: TableColumn[] = [
    { id: "email", label: "Email" },
    { id: "when", label: "When" },
    { id: "outcome", label: "Outcome" },
    { id: "by", label: "Sent by" },
];

export function LoginView({
    context,
    login,
    history,
    notice,
}: {
    context: AccountContext;
    login: LoginRow;
    history: HistoryRow[];
    notice: OperatorNotice;
}) {
    const zone = context.me.account.timeZone;
    const send = useSendByHand();
    const submit = useSubmit();
    const [asking, setAsking] = useState<"reset" | "delete" | null>(null);
    const rows = history.map((row, index) => ({ ...row, key: `${row.at}-${index}` }));
    const close = (open: boolean) => (open ? undefined : setAsking(null));

    return (
        <OperatorPage
            context={context}
            page="logins"
            back={{ href: "/admin", label: "All logins" }}
            title={login.email}
            notice={notice}
            actions={
                <Menu
                    label={`Actions for ${login.email}`}
                    placement="bottom end"
                    trigger={
                        <Button variant="outlined">
                            Actions
                            <Icon icon={ChevronDown} size="sm" />
                        </Button>
                    }
                >
                    {login.emailConfirmedAt ? null : (
                        <MenuItem
                            id="confirmation"
                            label="Resend confirmation"
                            icon={MailCheck}
                            onAction={() => send("confirmation", login)}
                        />
                    )}
                    <MenuItem
                        id="reset"
                        label="Send password reset"
                        icon={KeyRound}
                        onAction={() => send("reset", login)}
                    />
                    {/* The last resort for a lost authenticator,
              once satisfied some other way who the person is. Never
              mentioned in public; its emails do not say who reset it. */}
                    {login.twoFactor === "none" ? null : (
                        <MenuItem
                            id="two-factor"
                            label="Reset two-factor sign-in"
                            icon={RotateCcw}
                            onAction={() => setAsking("reset")}
                        />
                    )}
                    <MenuSeparator />
                    {/* The operator deletes a login, never
              an account's only admin, which the API checks. */}
                    <MenuItem
                        id="delete"
                        label="Delete login"
                        icon={Trash2}
                        tone="danger"
                        onAction={() => setAsking("delete")}
                    />
                </Menu>
            }
        >
            <dl className="operator-facts">
                <div>
                    <dt>Signed up</dt>
                    <dd>{formatDateTime(login.createdAt, zone, "en")}</dd>
                </div>
                <div>
                    <dt>Accounts</dt>
                    <dd>
                        {login.accounts
                            .map((account) => `${account.name} (${account.role})`)
                            .join(", ") || "None"}
                    </dd>
                </div>
                <div>
                    <dt>Address</dt>
                    <dd>{addressText(login, zone)}</dd>
                </div>
                <div>
                    <dt>Latest confirmation email</dt>
                    <dd>{emailStateText(login.confirmation, zone)}</dd>
                </div>
                <div>
                    <dt>Latest reset email</dt>
                    <dd>{emailStateText(login.reset, zone)}</dd>
                </div>
                <div>
                    <dt>Two-factor sign-in</dt>
                    <dd>{twoFactorLabel(login.twoFactor, zone)}</dd>
                </div>
            </dl>

            {history.length === 0 ? (
                <Text muted>No email recorded in the last 90 days.</Text>
            ) : (
                <Table
                    caption={`Emails sent to ${login.email} in the last 90 days, newest first`}
                    columns={HISTORY}
                    rows={rows}
                    rowKey={(row) => row.key}
                    rowLabel={(row) => kindText(row.kind, row.late)}
                    narrowLayout="cards"
                    cell={(row, column) => {
                        if (column === "email") return kindText(row.kind, row.late);
                        if (column === "when") return formatDateTime(row.at, zone, "en");
                        if (column === "outcome") return historyOutcomeText(row);
                        // The product, unless an operator pressed a button.
                        return row.operatorEmail ?? "AnalyticsTrend";
                    }}
                />
            )}

            <AlertDialog
                isOpen={asking === "reset"}
                onOpenChange={close}
                title="Reset two-factor sign-in?"
                confirmLabel="Reset two-factor sign-in"
                onConfirm={() => void submit({ intent: "two-factor-reset" }, { method: "post" })}
            >
                {login.email} is signed out everywhere and sets up a new authenticator at their next
                sign-in. They and the Admins of their accounts are emailed that it was reset,
                without saying by whom.
            </AlertDialog>
            {/* Asked first since the move to the library: a deleted login cannot be
          brought back. */}
            <AlertDialog
                isOpen={asking === "delete"}
                onOpenChange={close}
                title={`Delete ${login.email}?`}
                confirmLabel="Delete login"
                onConfirm={() => void submit({ intent: "delete-login" }, { method: "post" })}
            >
                The login is deleted and signed out everywhere. This cannot be undone.
            </AlertDialog>
        </OperatorPage>
    );
}

export async function loader({
    request,
    params,
}: {
    request: Request;
    params: { userId?: string };
}) {
    const { login, history } = await operatorJson<{ login: LoginRow; history: HistoryRow[] }>(
        `/api/admin/logins/${encodeURIComponent(params.userId ?? "")}`,
        request,
    );
    return { context: await loadAccountContext(request), login, history };
}

export async function action({
    request,
    params,
}: {
    request: Request;
    params: { userId?: string };
}) {
    const form = await request.formData();
    // The login comes from the URL, as the API checks it, not a hidden field.
    if (form.get("intent") === "delete-login") {
        const response = await apiFetch(
            `/api/admin/logins/${encodeURIComponent(params.userId ?? "")}`,
            { method: "DELETE" },
            request,
        );
        if (response.ok) return redirect("/admin");
        const body = (await response.json().catch(() => ({}))) as {
            error?: string;
            accounts?: { name: string }[];
        };
        if (!body.accounts?.length)
            return {
                notice: { text: body.error ?? "The login could not be deleted.", failed: true },
            };
        const names = body.accounts.map((account) => account.name);
        const list =
            names.length === 1 ? names[0] : `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`;
        const which = names.length === 1 ? "that account" : "those accounts";
        return {
            notice: {
                text: `This login is the only admin of ${list}. Delete ${which} first.`,
                failed: true,
            },
        };
    }
    if (form.get("intent") === "two-factor-reset") {
        const response = await apiFetch(
            `/api/admin/logins/${encodeURIComponent(params.userId ?? "")}/two-factor-reset`,
            { method: "POST" },
            request,
        );
        return {
            notice: response.ok
                ? {
                      text: "Two-factor sign-in was reset. They set it up again at their next sign-in.",
                  }
                : { text: "Two-factor sign-in could not be reset.", failed: true },
        };
    }
    return sendByHand(request, form.get("intent"), params.userId ?? "");
}

export default function AdminLoginRoute() {
    const data = useLoaderData<typeof loader>();
    const result = useActionData<typeof action>();
    return (
        <LoginView
            {...data}
            notice={(result as { notice?: OperatorNotice } | undefined)?.notice ?? null}
        />
    );
}
