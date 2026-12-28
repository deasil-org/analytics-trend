import {
    Button,
    FormActions,
    FormMessage,
    LinkButton,
    Radio,
    RadioGroup,
    Switch,
    Text,
} from "deasil-components";
import { redirect, useActionData, useLoaderData } from "react-router";
import { ItemHeader, ItemPage, RouteForm } from "../components/item-page.tsx";
import { ProjectChecklist } from "../components/project-checklist.tsx";
import { Shell } from "../components/shell.tsx";
import { loadMessages } from "../i18n/messages.server.ts";
import { type MetaArgs, metaT, useT, createTranslator } from "../i18n/react.tsx";
import { apiFetch } from "../lib/api.ts";
import { atLeast, roleLabel, type AccountContext } from "../lib/dashboard.ts";
import { loadAccountContext } from "../lib/dashboard.server.ts";
import { privateMeta } from "../lib/seo.ts";
import { ROLES } from "./account-member-invite.tsx";
import { isOnlyAdmin, type Member, type MembersData } from "./account-members.tsx";
import "../styles/dashboard-pages.css";

export function meta({ matches = [] }: MetaArgs = {}) {
    // The page, not the member: a title is no place for someone's address.
    return privateMeta(metaT(matches, "account").t("editMember"));
}

const BACK = "/account/members";

/**
 * Account → Members → Edit member: a member's role,
 * the projects they see and whether they may use access tokens, on a page of
 * its own and saved together. `member` is null for a viewer who is not an admin, who
 * is told so in place of the form.
 */
export function EditMemberView({
    context,
    member,
    soleAdmin,
    error,
    projectsError = null,
}: {
    context: AccountContext;
    member: Member | null;
    soleAdmin: boolean;
    error: string | null;
    projectsError?: string | null;
}) {
    const ta = useT("account");
    const td = useT("dashboard");
    const { account } = context.me;
    const title = ta("editMember");
    return (
        <Shell context={context} page="account-members">
            <ItemPage>
                <ItemHeader
                    back={{ href: BACK, label: ta("backToMembers") }}
                    title={title}
                    description={member?.email}
                />
                {!member || !atLeast(account.role, "admin") ? (
                    // Said plainly rather than offering a form the API would refuse.
                    <Text>{ta("onlyAdminsMembers", { account: account.name })}</Text>
                ) : soleAdmin ? (
                    // The account's one admin, who is the viewer: their role cannot
                    // change, and an Admin has no switch to set.
                    <Text>{ta("onlyAdminStays", { account: account.name })}</Text>
                ) : (
                    <>
                        {error ? <FormMessage tone="danger" title={error} /> : null}
                        <RouteForm aria-label={title} className="member-fields">
                            <RadioGroup label={ta("role")} name="role" defaultValue={member.role}>
                                {ROLES.map((role) => (
                                    <Radio key={role} value={role}>
                                        {roleLabel(role, td)}
                                    </Radio>
                                ))}
                            </RadioGroup>
                            {/* An Admin starts with every project ticked: made Read or
                  Write, they keep seeing what they saw. */}
                            <ProjectChecklist
                                projects={context.projects}
                                defaultValue={
                                    member.projects === "all"
                                        ? context.projects.map((project) => project.id)
                                        : member.projects.map((project) => project.id)
                                }
                                error={projectsError}
                            />
                            {/* The switch is for everyone but an Admin, who may always use
                  access tokens. Which of the two shows follows the role that
                  is chosen, in the stylesheet, so it works before the script
                  has loaded. Saved with the role: an Admin made Write with
                  the switch on keeps their tokens. */}
                            <div className="member-tokens-switch">
                                <Switch
                                    name="tokensAllowed"
                                    value="yes"
                                    defaultSelected={member.tokensAllowed}
                                    description={ta("allowTokensHelp")}
                                >
                                    {ta("allowTokens")}
                                </Switch>
                            </div>
                            <Text muted className="member-tokens-always">
                                {ta("adminAlwaysTokens")}
                            </Text>
                            <FormActions>
                                <Button type="submit">{ta("saveChanges")}</Button>
                                <LinkButton variant="outlined" href={BACK}>
                                    {ta("cancel")}
                                </LinkButton>
                            </FormActions>
                        </RouteForm>
                    </>
                )}
            </ItemPage>
        </Shell>
    );
}

export async function loader({
    request,
    params,
}: {
    request: Request;
    params: { userId?: string };
}) {
    const context = await loadAccountContext(request);
    // A non-admin gets the explanation, not anyone's details.
    if (!atLeast(context.me.account.role, "admin"))
        return { context, member: null, soleAdmin: false };

    const response = await apiFetch(`/api/accounts/${context.me.account.id}/members`, {}, request);
    if (!response.ok) throw new Error(`Members responded ${response.status}`);
    const { members } = (await response.json()) as MembersData;
    const member = members.find((each) => each.userId === params.userId);
    // Someone removed since, or of another account: there is no page for them.
    if (!member) throw new Response(null, { status: 404 });
    return { context, member, soleAdmin: isOnlyAdmin(member, members) };
}

export async function action({
    request,
    params,
}: {
    request: Request;
    params: { userId?: string };
}) {
    const form = await request.formData();
    // The account comes from the session, checked by the API, never the form.
    const { me } = await loadAccountContext(request);
    const ta = createTranslator(me.locale, loadMessages(me.locale, ["account"]), "account");
    const role = form.get("role");
    const projects = form.getAll("projects").map(String);
    // Refused here, before anything is sent: such a member would see nothing.
    if (role !== "admin" && projects.length === 0) return { projectsError: ta("projectsChoice") };
    const response = await apiFetch(
        `/api/accounts/${me.account.id}/members/${encodeURIComponent(params.userId ?? "")}`,
        {
            method: "PATCH",
            headers: { "content-type": "application/json" },
            // An Admin has no switch and sees every project: theirs are left as
            // they are stored. For anyone else a switch that was left off is sent
            // as off, which is what deletes their tokens.
            body: JSON.stringify(
                role === "admin"
                    ? { role }
                    : { role, tokensAllowed: form.get("tokensAllowed") === "yes", projects },
            ),
        },
        request,
    );
    if (!response.ok) {
        const body = (await response.json().catch(() => ({}))) as { error?: string };
        return { error: body.error ?? ta("notChanged") };
    }
    return redirect(BACK);
}

export default function EditMemberRoute() {
    const data = useLoaderData<typeof loader>();
    const result = useActionData<typeof action>();
    return (
        <EditMemberView
            context={data.context}
            member={data.member}
            soleAdmin={data.soleAdmin}
            error={(result && "error" in result && result.error) || null}
            projectsError={(result && "projectsError" in result && result.projectsError) || null}
        />
    );
}
