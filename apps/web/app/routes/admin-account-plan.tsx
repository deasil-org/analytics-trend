import { Button, FormActions, FormMessage, LinkButton, Radio, RadioGroup } from "deasil-components";
import { hostedOnly } from "../lib/site-guards.server.ts";
import { redirect, useActionData, useLoaderData } from "react-router";
import { PAID_PLANS } from "../../../api/src/plans/plans.ts";
import { ItemHeader, ItemPage, RouteForm } from "../components/item-page.tsx";
import { Shell } from "../components/shell.tsx";
import { errorOf, jsonBody, operatorJson } from "../lib/admin.server.ts";
import { apiFetch } from "../lib/api.ts";
import type { AccountContext } from "../lib/dashboard.ts";
import { loadAccountContext } from "../lib/dashboard.server.ts";
import { privateMeta } from "../lib/seo.ts";
import { planText, type AdminAccount } from "./admin-accounts.tsx";

export function meta() {
    return privateMeta("Change plan · Operator");
}

const BACK = "/admin/accounts";

/** Every plan an operator can set: the free trial, then the paid plans. */
export const PLAN_CHOICES = [
    { id: "trial", name: "Free trial" },
    ...PAID_PLANS.map((plan) => ({ id: plan.id, name: plan.name })),
];

/**
 * Operator → Accounts → Change plan: an account's
 * plan, set by hand until billing exists, on a page
 * of its own.
 */
export function ChangePlanView({
    context,
    account,
    error,
}: {
    context: AccountContext;
    account: AdminAccount;
    error?: string;
}) {
    return (
        <Shell context={context} page="admin" operatorPage="accounts">
            <ItemPage>
                <ItemHeader
                    back={{ href: BACK, label: "Back to accounts" }}
                    title={`Change ${account.name}'s plan`}
                    description={planText(account)}
                />
                {error ? <FormMessage tone="danger" title={error} /> : null}
                <RouteForm aria-label={`Change ${account.name}'s plan`}>
                    <RadioGroup label="Plan" name="plan" defaultValue={account.plan} isRequired>
                        {PLAN_CHOICES.map((plan) => (
                            <Radio key={plan.id} value={plan.id}>
                                {plan.name}
                            </Radio>
                        ))}
                    </RadioGroup>
                    <FormActions>
                        <Button type="submit">Set plan</Button>
                        <LinkButton variant="plain" href={BACK}>
                            Cancel
                        </LinkButton>
                    </FormActions>
                </RouteForm>
            </ItemPage>
        </Shell>
    );
}

export async function loader({
    request,
    params,
}: {
    request: Request;
    params: { accountId?: string };
}) {
    await hostedOnly();
    const { accounts } = await operatorJson<{ accounts: AdminAccount[] }>(
        "/api/admin/accounts",
        request,
    );
    const account = accounts.find((one) => one.id === params.accountId);
    if (!account) throw new Response("Not found", { status: 404 });
    return { context: await loadAccountContext(request), account };
}

export async function action({
    request,
    params,
}: {
    request: Request;
    params: { accountId?: string };
}) {
    await hostedOnly();
    const form = await request.formData();
    // The account comes from the URL, as the API checks it, never the form.
    const response = await apiFetch(
        `/api/admin/accounts/${encodeURIComponent(params.accountId ?? "")}/plan`,
        { method: "POST", ...jsonBody({ plan: form.get("plan") }) },
        request,
    );
    if (!response.ok) return { error: await errorOf(response, "The plan could not be set.") };
    return redirect(BACK);
}

export default function AdminChangePlanRoute() {
    const data = useLoaderData<typeof loader>();
    const result = useActionData<typeof action>();
    return (
        <ChangePlanView
            context={data.context}
            account={data.account}
            error={(result as { error?: string } | undefined)?.error}
        />
    );
}
