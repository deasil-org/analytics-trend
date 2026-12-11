import { Button, FormMessage, LinkButton, Text, TextField } from "deasil-components";
import { useT, type MetaArgs, metaT, useLocale, useLocalePath } from "../i18n/react.tsx";
import { AuthReassurance, AuthShell } from "../components/auth-shell.tsx";
import { Form, redirect, useActionData, useLoaderData } from "react-router";
import { apiFetch, forwardCookies } from "../lib/api.ts";
import type { Role } from "../lib/dashboard.ts";
import { privateMeta } from "../lib/seo.ts";
import { localizePath } from "../i18n/locales.ts";
import { requestLocale, requestT } from "../i18n/messages.server.ts";

export function meta({ matches = [] }: MetaArgs = {}) {
    return privateMeta(metaT(matches, "links").t("invitationTitle"));
}

// What GET /api/invitations/:token answers with.
export type InvitationInfo = {
    accountName: string;
    email: string;
    role: Role;
    invitedByEmail: string;
    open: boolean;
    hasLogin: boolean;
    // Every project a Read or Write invitation was for has been deleted since:
    // it still stands, but joining would show nothing, so it cannot be accepted.
    projectGone: boolean;
};

/**
 * The page an invitation link opens. What it offers depends on who opens it:
 * the invited address joins; anyone else signed in is asked to
 * sign out first; nobody signed in either signs in or sets a password.
 */
export function InvitationPage({
    token,
    invitation,
    signedInAs,
    error,
}: {
    token: string;
    invitation: InvitationInfo | null;
    signedInAs: string | null;
    error: string | null;
}) {
    const tl = useT("links");
    const locale = useLocale();
    const localePath = useLocalePath();
    const here = localizePath(`/invitations/${token}`, locale);
    const title = !invitation
        ? tl("notFound")
        : !invitation.open
          ? tl("closed")
          : tl("joinNamed", { account: invitation.accountName });

    return (
        <AuthShell
            title={title}
            aside={
                invitation?.open &&
                !invitation.projectGone &&
                !signedInAs &&
                !invitation.hasLogin ? (
                    <AuthReassurance />
                ) : undefined
            }
        >
            {!invitation ? (
                <Text muted>{tl("checkLink")}</Text>
            ) : !invitation.open ? (
                <Text muted>{tl("expiredAsk", { inviter: invitation.invitedByEmail })}</Text>
            ) : invitation.projectGone ? (
                <Text muted>{tl("invitationProjectGone")}</Text>
            ) : (
                <>
                    <Text muted>
                        {tl(
                            invitation.role === "admin"
                                ? "invitedAdmin"
                                : invitation.role === "write"
                                  ? "invitedWrite"
                                  : "invitedRead",
                            {
                                inviter: invitation.invitedByEmail,
                                email: invitation.email,
                            },
                        )}
                    </Text>

                    {error ? <FormMessage tone="danger" title={error} /> : null}

                    {signedInAs === invitation.email ? (
                        <Form method="post" className="auth-form">
                            <input type="hidden" name="intent" value="accept" />
                            <Button type="submit" size="lg" className="auth-submit">
                                {tl("joinNamed", { account: invitation.accountName })}
                            </Button>
                        </Form>
                    ) : signedInAs ? (
                        <>
                            <Text muted>
                                {tl("signedInAsOther", {
                                    signedIn: signedInAs,
                                    email: invitation.email,
                                })}
                            </Text>
                            <Form method="post" action="/logout" className="auth-form">
                                <input type="hidden" name="next" value={here} />
                                <Button type="submit" variant="outlined" className="auth-submit">
                                    {tl("signOut")}
                                </Button>
                            </Form>
                        </>
                    ) : invitation.hasLogin ? (
                        <LinkButton
                            className="auth-submit"
                            href={`${localePath("/login")}?${new URLSearchParams({ next: here })}`}
                        >
                            {tl("signInToJoin")}
                        </LinkButton>
                    ) : (
                        <Form method="post" className="auth-form">
                            <input type="hidden" name="intent" value="signup" />
                            {/* The address is the invitation's: the admin chose it, and it is
                  what the account's domain labels are judged on. */}
                            <Text muted>
                                {tl.rich(
                                    "loginWillBe",
                                    { email: invitation.email },
                                    { strong: (chunks) => <strong>{chunks}</strong> },
                                )}
                            </Text>
                            <TextField
                                label={tl("password")}
                                name="password"
                                type="password"
                                isRequired
                                minLength={12}
                                autoComplete="new-password"
                                description={tl("passwordRule")}
                            />
                            <Button type="submit" size="lg" className="auth-submit">
                                {tl("createAndJoin")}
                            </Button>
                        </Form>
                    )}
                </>
            )}
        </AuthShell>
    );
}

export async function loader({
    request,
    params,
}: {
    request: Request;
    params: { token?: string };
}) {
    const token = params.token ?? "";
    const [invitationResponse, meResponse] = await Promise.all([
        apiFetch(`/api/invitations/${encodeURIComponent(token)}`),
        apiFetch("/api/me", {}, request),
    ]);

    // A 404 is an answer, not a failure: the link is wrong, or its account has
    // since been deleted, and the page says so.
    if (!invitationResponse.ok && invitationResponse.status !== 404) {
        throw new Error(`Invitation responded ${invitationResponse.status}`);
    }
    const invitation = invitationResponse.ok
        ? ((await invitationResponse.json()) as InvitationInfo)
        : null;
    const signedInAs = meResponse.ok
        ? ((await meResponse.json()) as { email: string }).email
        : null;

    return { token, invitation, signedInAs };
}

export async function action({
    request,
    params,
}: {
    request: Request;
    params: { token?: string };
}) {
    const token = encodeURIComponent(params.token ?? "");
    const form = await request.formData();

    const response =
        form.get("intent") === "accept"
            ? await apiFetch(`/api/invitations/${token}/accept`, { method: "POST" }, request)
            : await apiFetch(`/api/invitations/${token}/signup`, {
                  method: "POST",
                  headers: { "content-type": "application/json" },
                  body: JSON.stringify({
                      password: form.get("password"),
                      locale: requestLocale(request),
                  }),
              });

    if (!response.ok) {
        const body = (await response.json().catch(() => ({}))) as { error?: string };
        return { error: body.error ?? requestT(request, "links")("somethingWrong") };
    }

    // The API's cookie, handed straight back. A new login sets up two-factor
    // sign-in first, then lands in the account it joined;
    // someone already signed in goes straight there.
    const headers = forwardCookies(response);
    return redirect(
        form.get("intent") === "accept"
            ? "/projects"
            : localizePath("/login/setup", requestLocale(request)),
        { headers },
    );
}

export default function Invitation() {
    const data = useLoaderData<typeof loader>();
    const result = useActionData<typeof action>();
    return <InvitationPage {...data} error={result?.error ?? null} />;
}
