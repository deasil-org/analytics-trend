import { Badge, FormMessage, Table, type TableColumn } from "deasil-components";
import { useLoaderData } from "react-router";
import { OperatorPage } from "../components/operator-page.tsx";
import { operatorJson } from "../lib/admin.server.ts";
import { count } from "../lib/counts.ts";
import type { AccountContext } from "../lib/dashboard.ts";
import { loadAccountContext } from "../lib/dashboard.server.ts";
import { usePlugins, viewOf } from "../lib/plugins.tsx";
import { privateMeta } from "../lib/seo.ts";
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
    // Events this month, summed over its projects.
    usage: number;
    // Each plug-in's column, under its name (lib/plugins.tsx).
    plugins?: Record<string, unknown>;
};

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
    { id: "usage", label: "Events this month", numeric: true },
    { id: "projects", label: "Projects" },
];

export function AccountsView({
    context,
    accounts,
    error,
}: {
    context: AccountContext;
    accounts: AdminAccount[];
    error?: string;
}) {
    // Each plug-in's column, after the core's.
    const pluginColumns = usePlugins().flatMap(({ name, adminAccountColumn }) =>
        adminAccountColumn ? [{ name, ...adminAccountColumn }] : [],
    );
    const columns = [
        ...COLUMNS,
        ...pluginColumns.map(({ name, header }) => ({ id: `plugin:${name}`, label: header })),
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
            case "usage":
                return count(account.usage, "en");
            default:
                return <ProjectList account={account} />;
        }
    };

    return (
        <OperatorPage context={context} page="accounts" title="Accounts">
            {error ? <FormMessage tone="danger" title={error} /> : null}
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
    const { accounts } = await operatorJson<{ accounts: AdminAccount[] }>(
        "/api/admin/accounts",
        request,
    );
    return { context: await loadAccountContext(request), accounts };
}

export default function AdminAccountsRoute() {
    return <AccountsView {...useLoaderData<typeof loader>()} />;
}
