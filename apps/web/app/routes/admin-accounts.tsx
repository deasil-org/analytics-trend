import { usePlugins, viewOf } from "../lib/plugins.tsx";
import {
    AlertDialog,
    Badge,
    Button,
    FormMessage,
    Heading,
    MenuItem,
    Table,
    Text,
    type TableColumn,
} from "deasil-components";
import { Pencil } from "lucide-react";
import { useState } from "react";
import { redirect, useActionData, useLoaderData, useSubmit } from "react-router";
import { isPlanId, planName } from "../../../api/src/plans/plans.ts";
import { RowMenu } from "../components/item-page.tsx";
import { OperatorPage } from "../components/operator-page.tsx";
import { errorOf, jsonBody, operatorJson } from "../lib/admin.server.ts";
import { apiFetch } from "../lib/api.ts";
import { writtenDay } from "../lib/billing.ts";
import type { AccountContext } from "../lib/dashboard.ts";
import { loadAccountContext } from "../lib/dashboard.server.ts";
import { privateMeta } from "../lib/seo.ts";
import { count } from "../lib/usage.ts";
import { isSelfHosted, useSite } from "../lib/site.tsx";
import { requireSite } from "../lib/site-guards.server.ts";

export function meta() {
    return privateMeta("Accounts · Operator");
}

export type AdminProject = {
    id: string;
    name: string;
    kind: string;
    eventCount: number;
    distinctNames: number;
    // A project of made-up data for the public demo.
    isDemo?: boolean;
};

export type AdminAccount = {
    id: string;
    name: string;
    members: { email: string; role: string }[];
    projects: AdminProject[];
    plan: string;
    // Events this month, summed over its projects.
    usage: number;
    planChanges: { from: string; to: string; by: string | null; createdAt: string }[];
    // The subscription's state and the trial's end.
    billingStatus: string;
    trialEndsAt: string | null;
    // Each plug-in's column, under its name (lib/plugins.tsx).
    plugins?: Record<string, unknown>;
};

// Whether billing is open, and with which provider.
export type AdminBilling = { openedAt: string | null; provider: string | null };

const STATUS: Record<string, string> = {
    active: "Paid · active",
    past_due: "Paid · payment due",
    ended: "Subscription ended",
};

export const planLabel = (plan: string) => (isPlanId(plan) ? planName(plan) : plan);

/** An account's plan in words: the plan, its last change and by whom, and the subscription's state. */
export function planText(account: AdminAccount): string {
    const last = account.planChanges[0];
    return [
        planLabel(account.plan),
        last ? `, from ${planLabel(last.from)} by ${last.by ?? "an operator"}` : "",
        STATUS[account.billingStatus] ? ` · ${STATUS[account.billingStatus]}` : "",
        account.billingStatus === "none" && account.trialEndsAt
            ? ` · Trial ends ${writtenDay(account.trialEndsAt, "en")}`
            : "",
    ].join("");
}

function BillingSection({ billing }: { billing: AdminBilling }) {
    const submit = useSubmit();
    const [asking, setAsking] = useState(false);
    return (
        // A part of the page, not a band across it, so a section of ours with the
        // library's heading rather than its Section.
        <section aria-labelledby="billing-head" className="operator-section">
            <Heading level={2} size="lg" id="billing-head">
                Billing
            </Heading>
            {billing.openedAt ? (
                <Text>{`Billing opened on ${writtenDay(billing.openedAt, "en")} with ${billing.provider ?? "no provider"}.`}</Text>
            ) : !billing.provider ? (
                <Text>Set BILLING_PROVIDER on the server to open billing.</Text>
            ) : (
                <>
                    <Text>
                        {`Opening billing with ${billing.provider} starts the trials' clock. Every account on the free trial gets three months from today, and new accounts get three months from signup. It cannot be undone here.`}
                    </Text>
                    <div>
                        <Button onPress={() => setAsking(true)}>Open billing</Button>
                    </div>
                    {/* Asked first since the move to the library: it cannot be undone
              here. */}
                    <AlertDialog
                        isOpen={asking}
                        onOpenChange={setAsking}
                        title={`Open billing with ${billing.provider}?`}
                        confirmLabel="Open billing"
                        tone="accent"
                        onConfirm={() =>
                            void submit({ intent: "open-billing" }, { method: "post" })
                        }
                    >
                        Every account on the free trial gets three months from today. It cannot be
                        undone here.
                    </AlertDialog>
                </>
            )}
        </section>
    );
}

// The demo's volume is made up; labelled so it is never read as a customer's.
function AccountName({ account }: { account: AdminAccount }) {
    const demo = account.projects.length > 0 && account.projects.every((project) => project.isDemo);
    return (
        <>
            {account.name}
            {demo ? (
                <>
                    {" "}
                    <Badge>Demo</Badge>
                </>
            ) : null}
        </>
    );
}

function memberList(account: AdminAccount): string {
    return account.members.map((member) => `${member.email} (${member.role})`).join(", ") || "—";
}

// A project may accumulate 200 distinct event names. Showing the
// threshold beside the number is what makes this screen answer "is anything
// wrong" at a glance rather than requiring the reader to remember the cap.
const DISTINCT_NAME_CAP = 200;

// Each project on a line of its own inside its account's row: the library's
// table has a row for each account and no cell spans rows.
function ProjectList({ account }: { account: AdminAccount }) {
    if (account.projects.length === 0) return <>No projects yet</>;
    return (
        <ul className="operator-projects">
            {account.projects.map((project) => (
                <li key={project.id}>
                    {`${project.name}: ${count(project.eventCount, "en")} events, ${project.distinctNames} distinct names`}
                    {project.distinctNames >= DISTINCT_NAME_CAP ? (
                        // Stated in words, not colour. This is the one reading of the
                        // screen that requires action, and a red cell alone says nothing
                        // to a screen reader.
                        <strong> at the cap</strong>
                    ) : null}
                </li>
            ))}
        </ul>
    );
}

const COLUMNS: TableColumn[] = [
    { id: "account", label: "Account" },
    { id: "members", label: "Members" },
    { id: "plan", label: "Plan" },
    { id: "usage", label: "Events this month", numeric: true },
    { id: "projects", label: "Projects" },
    { id: "actions", label: "Actions" },
];

export function AccountsView({
    context,
    accounts,
    billing,
    error,
}: {
    context: AccountContext;
    accounts: AdminAccount[];
    /** Null on a self-hosted copy, which has no billing. */
    billing: AdminBilling | null;
    error?: string;
}) {
    // A self-hosted copy has no plans: no plan column, and nothing in the row menu.
    const hosted = !isSelfHosted(useSite());
    const coreColumns = hosted
        ? COLUMNS
        : COLUMNS.filter((column) => column.id !== "plan" && column.id !== "actions");
    // Each plug-in's column, before the row's actions.
    const pluginColumns = usePlugins().flatMap(({ name, adminAccountColumn }) =>
        adminAccountColumn ? [{ name, ...adminAccountColumn }] : [],
    );
    const columns = [
        ...coreColumns.filter((column) => column.id !== "actions"),
        ...pluginColumns.map(({ name, header }) => ({ id: `plugin:${name}`, label: header })),
        ...coreColumns.filter((column) => column.id === "actions"),
    ];
    const cell = (account: AdminAccount, column: string) => {
        const plugin = pluginColumns.find(({ name }) => column === `plugin:${name}`);
        if (plugin) {
            const view = viewOf(account.plugins, plugin.name);
            return view === null ? null : <plugin.Cell accountId={account.id} view={view} />;
        }
        switch (column) {
            case "account":
                return <AccountName account={account} />;
            case "members":
                return memberList(account);
            case "plan":
                return planText(account);
            case "usage":
                return count(account.usage, "en");
            case "projects":
                return <ProjectList account={account} />;
            default:
                // The plan is set by hand until billing exists, on a page of its own.
                return (
                    <RowMenu name={account.name}>
                        <MenuItem
                            id="plan"
                            label="Change plan"
                            icon={Pencil}
                            href={`/admin/accounts/${account.id}/plan`}
                        />
                    </RowMenu>
                );
        }
    };

    return (
        <OperatorPage context={context} page="accounts" title="Accounts">
            {error ? <FormMessage tone="danger" title={error} /> : null}
            {billing ? <BillingSection billing={billing} /> : null}
            <Table
                caption="Every account, its projects, and how much each is ingesting"
                columns={columns}
                rows={accounts}
                rowKey={(account) => account.id}
                rowLabel={(account) => account.name}
                cell={cell}
                narrowLayout="cards"
            />
        </OperatorPage>
    );
}

export async function loader({ request }: { request: Request }) {
    const hosted = (await requireSite()).edition === "hosted";
    const [{ accounts }, billing] = await Promise.all([
        operatorJson<{ accounts: AdminAccount[] }>("/api/admin/accounts", request),
        hosted ? operatorJson<AdminBilling>("/api/admin/billing", request) : null,
    ]);
    return { context: await loadAccountContext(request), accounts, billing };
}

export async function action({ request }: { request: Request }) {
    const form = await request.formData();
    // The one switch that turns billing on.
    if (form.get("intent") !== "open-billing") return { error: "Unknown action" };
    const opened = await apiFetch(
        "/api/admin/billing/open",
        { method: "POST", ...jsonBody({}) },
        request,
    );
    if (!opened.ok) return { error: await errorOf(opened, "Billing could not be opened.") };
    return redirect("/admin/accounts");
}

export default function AdminAccountsRoute() {
    const data = useLoaderData<typeof loader>();
    const result = useActionData<typeof action>();
    return (
        <AccountsView {...data} error={result && "error" in result ? result.error : undefined} />
    );
}
