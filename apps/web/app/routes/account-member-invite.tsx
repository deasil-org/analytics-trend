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
import { useActionData, useLoaderData } from "react-router";
import { InvitationLink, type InvitationLinkData } from "../components/invitation-link.tsx";
import { ProjectChecklist } from "../components/project-checklist.tsx";
import { ItemHeader, ItemPage, RouteForm } from "../components/item-page.tsx";
import { Shell } from "../components/shell.tsx";
import { loadMessages } from "../i18n/messages.server.ts";
import { type MetaArgs, metaT, useLocale, useT, createTranslator } from "../i18n/react.tsx";
import { apiFetch } from "../lib/api.ts";
import { atLeast, roleLabel, type AccountContext, type Role } from "../lib/dashboard.ts";
import { loadAccountContext } from "../lib/dashboard.server.ts";
import { privateMeta } from "../lib/seo.ts";
import type { OpenInvitation } from "./account-members.tsx";
import "../styles/dashboard-pages.css";

export function meta({ matches = [] }: MetaArgs = {}) {
    return privateMeta(metaT(matches, "account").t("inviteSomeone"));
}

// An invitation's link is on this page once; the back button must not bring
// it back from a cache.
export function headers() {
    return { "Cache-Control": "no-store" };
}

export type InviteResult = {
    error?: string;
    link?: InvitationLinkData;
    // The API refused to invite an address outside the verified domains until
    // the admin confirms; carried back so "Invite anyway" resends it.
    confirmExternal?: { email: string; role: Role; projects: string[]; domains: string[] };
    // A Read or Write invitation with no project ticked, refused before it was
    // sent; the address and role come back to start the form from.
    projectsError?: string;
    email?: string;
    role?: Role;
} | null;

export const ROLES: Role[] = ["read", "write", "admin"];
const BACK = "/account/members";

/**
 * Account → Members → Invite someone: the form that
 * invites one person, on a page of its own. Once the invitation is made the
 * page shows its link in place of the form, the one time it can be shown.
 */
export function InviteView({ context, result }: { context: AccountContext; result: InviteResult }) {
    const ta = useT("account");
    const td = useT("dashboard");
    const locale = useLocale();
    const { me } = context;
    const link = result?.link;
    const asked = result?.confirmExternal;
    const again = asked ?? result;
    const title = link ? ta("invitationLink") : ta("inviteSomeone");
    return (
        <Shell context={context} page="account-members">
            <ItemPage>
                <ItemHeader back={{ href: BACK, label: ta("backToMembers") }} title={title} />
                {/* Without a confirmed address there is no form, which the API
                    would refuse: inviting waits for one. The notice at the top
                    of every page says so, with the button for a new link. */}
                {!atLeast(me.account.role, "admin") ? (
                    // Said plainly rather than offering a form the API would refuse.
                    <Text>{ta("onlyAdminsMembers", { account: me.account.name })}</Text>
                ) : !me.emailConfirmed ? null : link ? (
                    <InvitationLink link={link}>
                        <div className="shown-once-next">
                            <LinkButton href={BACK}>{ta("backToMembers")}</LinkButton>
                            <LinkButton variant="outlined" href={`${BACK}/invite`}>
                                {ta("inviteAnother")}
                            </LinkButton>
                        </div>
                    </InvitationLink>
                ) : (
                    <>
                        {result?.error ? <FormMessage tone="danger" title={result.error} /> : null}
                        {asked ? (
                            // A question, not a failure: the address is outside the account's
                            // domains, and inviting it anyway is the admin's to choose.
                            <section role="alert" className="invite-external">
                                <Text weight="semibold">{ta("outsideDomain")}</Text>
                                <Text>
                                    {ta("markedExternal", {
                                        email: asked.email,
                                        domains: new Intl.ListFormat(locale, {
                                            type: "conjunction",
                                        }).format(asked.domains),
                                    })}
                                </Text>
                                <RouteForm aria-label={ta("outsideDomain")}>
                                    <input type="hidden" name="email" value={asked.email} />
                                    <input type="hidden" name="role" value={asked.role} />
                                    {asked.projects.map((id) => (
                                        <input key={id} type="hidden" name="projects" value={id} />
                                    ))}
                                    <input type="hidden" name="confirmExternal" value="yes" />
                                    <FormActions>
                                        <Button type="submit" variant="outlined">
                                            {ta("inviteAnyway")}
                                        </Button>
                                    </FormActions>
                                </RouteForm>
                            </section>
                        ) : null}
                        {/* Keyed by what came back, so the address, role and projects
                that were asked about are the ones the form starts from. */}
                        <RouteForm
                            key={
                                again?.email
                                    ? `${again.email} ${again.role} ${asked?.projects.join(" ") ?? ""}`
                                    : "new"
                            }
                            aria-label={title}
                            className="member-fields"
                        >
                            <TextField
                                label={ta("email")}
                                name="email"
                                type="email"
                                isRequired
                                autoComplete="off"
                                defaultValue={again?.email}
                            />
                            {/* Read by default: the least a new member can do is the safest
                  thing to hand out by accident. */}
                            <RadioGroup
                                label={ta("role")}
                                name="role"
                                defaultValue={again?.role ?? "read"}
                            >
                                {ROLES.map((role) => (
                                    <Radio key={role} value={role}>
                                        {roleLabel(role, td)}
                                    </Radio>
                                ))}
                            </RadioGroup>
                            {/* None ticked to start: what a new member sees is chosen,
                  not assumed. */}
                            <ProjectChecklist
                                projects={context.projects}
                                defaultValue={asked?.projects ?? []}
                                error={result?.projectsError}
                            />
                            <FormActions>
                                <Button type="submit">{ta("createInvitation")}</Button>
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

export async function loader({ request }: { request: Request }) {
    return { context: await loadAccountContext(request) };
}

export async function action({ request }: { request: Request }): Promise<InviteResult> {
    const form = await request.formData();
    // The account comes from the session, checked by the API, never the form.
    const { me } = await loadAccountContext(request);
    const ta = createTranslator(me.locale, loadMessages(me.locale, ["account"]), "account");
    const role = (form.get("role") ?? "read") as Role;
    // An Admin sees every project, so the boxes, hidden for them, are not sent.
    const projects = role === "admin" ? [] : form.getAll("projects").map(String);
    if (role !== "admin" && projects.length === 0) {
        // Refused here, before anything is sent: such a member would see nothing.
        return {
            projectsError: ta("projectsChoice"),
            email: String(form.get("email") ?? "").trim(),
            role,
        };
    }
    const response = await apiFetch(
        `/api/accounts/${me.account.id}/invitations`,
        {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({
                email: form.get("email"),
                role,
                ...(role === "admin" ? {} : { projects }),
                ...(form.get("confirmExternal") === "yes" ? { confirmExternal: true } : {}),
            }),
        },
        request,
    );
    const body = (await response.json().catch(() => ({}))) as {
        error?: string;
        external?: boolean;
        domains?: string[];
        invitation?: OpenInvitation;
        link?: string;
        emailed?: boolean;
    };
    if (response.status === 409 && body.external) {
        // An address outside the verified domains: ask, rather than fail.
        return {
            confirmExternal: {
                email: String(form.get("email") ?? "")
                    .trim()
                    .toLowerCase(),
                role,
                projects,
                domains: body.domains ?? [],
            },
        };
    }
    if (!response.ok || !body.invitation || !body.link) {
        return { error: body.error ?? ta("invitationNotCreated") };
    }
    // Answered, not redirected: a redirect would drop the link, and this is the
    // one time it can be shown.
    return {
        link: { email: body.invitation.email, url: body.link, emailed: body.emailed === true },
    };
}

export default function InviteRoute() {
    const data = useLoaderData<typeof loader>();
    const result = useActionData<typeof action>();
    return <InviteView context={data.context} result={result ?? null} />;
}
