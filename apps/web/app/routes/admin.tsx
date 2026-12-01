import {
    Button,
    Checkbox,
    Link,
    LinkButton,
    MenuItem,
    SearchField,
    Table,
    Text,
    type TableColumn,
} from "deasil-components";
import { KeyRound, MailCheck } from "lucide-react";
import { Form, useActionData, useLoaderData, useSubmit } from "react-router";
import { RowMenu } from "../components/item-page.tsx";
import { OperatorPage, type OperatorNotice } from "../components/operator-page.tsx";
import {
    emailStateText,
    handResultText,
    type HandResult,
    type LoginRow,
} from "../lib/admin-email.ts";
import { operatorJson } from "../lib/admin.server.ts";
import { apiFetch } from "../lib/api.ts";
import type { AccountContext } from "../lib/dashboard.ts";
import { loadAccountContext } from "../lib/dashboard.server.ts";
import { formatDate, formatDateTime } from "../lib/dates.ts";
import { privateMeta } from "../lib/seo.ts";

export function meta() {
    return privateMeta("Logins · Operator");
}

// Every login and the state of its emails, with a menu on each to send them
// again. The operator screen's first page.

export type LoginFilters = { search: string; waiting: boolean; page: number };

function href(filters: LoginFilters, page: number): string {
    const query = new URLSearchParams();
    if (filters.search) query.set("search", filters.search);
    if (filters.waiting) query.set("waiting", "1");
    query.set("page", String(page));
    return `/admin?${query}`;
}

function accountsText(row: LoginRow): string {
    return row.accounts.map((account) => `${account.name} (${account.role})`).join(", ") || "None";
}

export function addressText(login: LoginRow, timeZone: string): string {
    return login.emailConfirmedAt
        ? `Confirmed ${formatDate(login.emailConfirmedAt, timeZone, "en")}`
        : "Not confirmed";
}

/**
 * Sends a login one of the emails an operator can send by hand. A menu entry
 * posts it at once, without asking: sending an email again changes nothing
 * else.
 */
export function useSendByHand() {
    const submit = useSubmit();
    return (intent: "confirmation" | "reset", login: LoginRow) =>
        void submit({ intent, userId: login.id }, { method: "post" });
}

const COLUMNS: TableColumn[] = [
    { id: "login", label: "Login" },
    { id: "signedUp", label: "Signed up" },
    { id: "accounts", label: "Accounts" },
    { id: "address", label: "Address" },
    { id: "confirmation", label: "Confirmation email" },
    { id: "reset", label: "Reset email" },
    { id: "actions", label: "Actions" },
];

export function LoginsView({
    context,
    logins,
    hasMore,
    filters,
    notice,
}: {
    context: AccountContext;
    logins: LoginRow[];
    hasMore: boolean;
    filters: LoginFilters;
    notice: OperatorNotice;
}) {
    const zone = context.me.account.timeZone;
    const send = useSendByHand();

    const cell = (login: LoginRow, column: string) => {
        switch (column) {
            case "login":
                return <Link href={`/admin/logins/${login.id}`}>{login.email}</Link>;
            case "signedUp":
                return formatDateTime(login.createdAt, zone, "en");
            case "accounts":
                return accountsText(login);
            case "address":
                return addressText(login, zone);
            case "confirmation":
                return emailStateText(login.confirmation, zone);
            case "reset":
                return emailStateText(login.reset, zone);
            default:
                return (
                    <RowMenu name={login.email}>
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
                    </RowMenu>
                );
        }
    };

    return (
        <OperatorPage context={context} page="logins" title="Logins" notice={notice}>
            <Form method="get" className="operator-filter">
                <SearchField
                    label="Search logins"
                    name="search"
                    defaultValue={filters.search}
                    autoComplete="off"
                />
                <Checkbox name="waiting" value="1" defaultSelected={filters.waiting}>
                    Waiting on an email
                </Checkbox>
                <Button type="submit" variant="outlined">
                    Filter
                </Button>
            </Form>

            {logins.length === 0 ? (
                <Text muted>No logins match.</Text>
            ) : (
                <Table
                    caption="Every login, newest first, with the latest of each email"
                    columns={COLUMNS}
                    rows={logins}
                    rowKey={(login) => login.id}
                    rowLabel={(login) => login.email}
                    cell={cell}
                    narrowLayout="cards"
                />
            )}

            {filters.page > 1 || hasMore ? (
                <nav aria-label="Pages of logins" className="operator-paging">
                    {filters.page > 1 ? (
                        <LinkButton
                            variant="outlined"
                            size="sm"
                            href={href(filters, filters.page - 1)}
                        >
                            Newer
                        </LinkButton>
                    ) : null}
                    {hasMore ? (
                        <LinkButton
                            variant="outlined"
                            size="sm"
                            href={href(filters, filters.page + 1)}
                        >
                            Older
                        </LinkButton>
                    ) : null}
                </nav>
            ) : null}
        </OperatorPage>
    );
}

export async function loader({ request }: { request: Request }) {
    const url = new URL(request.url);
    const page = Number.parseInt(url.searchParams.get("page") ?? "1", 10);
    const filters: LoginFilters = {
        search: url.searchParams.get("search") ?? "",
        waiting: url.searchParams.get("waiting") === "1",
        page: Number.isInteger(page) && page > 0 ? page : 1,
    };
    const query = new URLSearchParams();
    if (filters.search) query.set("search", filters.search);
    if (filters.waiting) query.set("waiting", "1");
    query.set("page", String(filters.page));

    const { logins, hasMore } = await operatorJson<{ logins: LoginRow[]; hasMore: boolean }>(
        `/api/admin/logins?${query}`,
        request,
    );
    return { context: await loadAccountContext(request), logins, hasMore, filters };
}

// Shared with a login's own page: both post the same two intents.
export async function sendByHand(
    request: Request,
    intent: FormDataEntryValue | null,
    userId: string,
): Promise<{ notice: OperatorNotice }> {
    if (intent !== "confirmation" && intent !== "reset") return { notice: null };
    const response = await apiFetch(
        `/api/admin/logins/${encodeURIComponent(userId)}/${intent}`,
        { method: "POST" },
        request,
    );
    const body = (await response.json().catch(() => ({}))) as HandResult | { error?: string };
    if (!response.ok)
        return {
            notice: {
                text: ("error" in body && body.error) || "That could not be sent.",
                failed: true,
            },
        };
    return { notice: { text: handResultText(body as HandResult) } };
}

export async function action({
    request,
}: {
    request: Request;
}): Promise<{ notice: OperatorNotice }> {
    const form = await request.formData();
    return sendByHand(request, form.get("intent"), String(form.get("userId") ?? ""));
}

export default function AdminLoginsRoute() {
    const data = useLoaderData<typeof loader>();
    const result = useActionData<typeof action>();
    return <LoginsView {...data} notice={result?.notice ?? null} />;
}
