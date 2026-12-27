import { Button, FormActions, FormMessage, LinkButton, NumberField, Text } from "deasil-components";
import { hostedOnly } from "../lib/site-guards.server.ts";
import { useActionData, useLoaderData } from "react-router";
import { CopyButton } from "../components/copy-button.tsx";
import { ItemHeader, ItemPage, RouteForm } from "../components/item-page.tsx";
import { Shell } from "../components/shell.tsx";
import { jsonBody, operatorJson } from "../lib/admin.server.ts";
import { apiFetch } from "../lib/api.ts";
import type { AccountContext } from "../lib/dashboard.ts";
import { loadAccountContext } from "../lib/dashboard.server.ts";
import { privateMeta } from "../lib/seo.ts";
import "../styles/dashboard-pages.css";

export function meta() {
    return privateMeta("Mint invite codes · Operator");
}

export type MintResult = { error?: string; codes?: string[] } | null;

const BACK = "/admin/invite-codes";
// The API mints one to a hundred at a time.
const MOST = 100;

/**
 * Operator → Invite codes → Mint codes. Once they
 * are minted the page shows them, ready to copy and hand out, in place of the
 * form.
 */
export function MintCodesView({
    context,
    result,
}: {
    context: AccountContext;
    result: MintResult;
}) {
    const codes = result?.codes;
    return (
        <Shell context={context} page="admin" operatorPage="invite-codes">
            <ItemPage>
                <ItemHeader
                    back={{ href: BACK, label: "Back to invite codes" }}
                    title={codes ? `Minted ${codes.length}` : "Mint codes"}
                />
                {codes ? (
                    <section role="status" aria-label="Minted codes" className="shown-once">
                        <div className="shown-once-value">
                            <code>{codes.join(" ")}</code>
                            <CopyButton value={codes.join("\n")} label="Copy codes" />
                        </div>
                        <Text muted>
                            They are on the list of invite codes too, until each is spent.
                        </Text>
                        <div className="shown-once-next">
                            <LinkButton href={BACK}>Back to invite codes</LinkButton>
                            <LinkButton variant="outlined" href={`${BACK}/new`}>
                                Mint more
                            </LinkButton>
                        </div>
                    </section>
                ) : (
                    <>
                        {result?.error ? <FormMessage tone="danger" title={result.error} /> : null}
                        <RouteForm aria-label="Mint codes">
                            <NumberField
                                label="How many"
                                name="count"
                                minValue={1}
                                maxValue={MOST}
                                defaultValue={5}
                                isRequired
                            />
                            <FormActions>
                                <Button type="submit">Mint codes</Button>
                                <LinkButton variant="outlined" href={BACK}>
                                    Cancel
                                </LinkButton>
                            </FormActions>
                        </RouteForm>
                    </>
                )}
            </ItemPage>
        </Shell>
    );
}

export async function loader({ request }: { request: Request }) {
    await hostedOnly();
    // A 404 to anyone but an operator, before anything else, as on every
    // operator page.
    await operatorJson("/api/admin/invites", request);
    return { context: await loadAccountContext(request) };
}

export async function action({ request }: { request: Request }): Promise<MintResult> {
    await hostedOnly();
    const form = await request.formData();
    const response = await apiFetch(
        "/api/admin/invites",
        { method: "POST", ...jsonBody({ count: Number(form.get("count")) }) },
        request,
    );
    if (!response.ok) return { error: "Those codes could not be minted." };
    const { codes } = (await response.json()) as { codes: string[] };
    // Answered, not redirected, so the codes are on the page to copy.
    return { codes };
}

export default function AdminMintCodesRoute() {
    const data = useLoaderData<typeof loader>();
    const result = useActionData<typeof action>();
    return <MintCodesView context={data.context} result={result ?? null} />;
}
