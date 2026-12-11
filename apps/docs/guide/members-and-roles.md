---
description: Inviting people to an account, what each role can do, and how the last admin is protected.
---

# Members and roles

On the free trial an account holds 100 people, counting open invitations: you and 99 more.
Revoking an invitation or removing a member frees a place. An account on a paid plan has
unlimited members.

One login can belong to several accounts. Switch between them from the account name at the top
of the sidebar.

## Roles

Every member has one of three roles in each account they belong to.

| Action | Read | Write | Admin |
|---|---|---|---|
| View every report and project setting | ✓ | ✓ | ✓ |
| See a project's write key | ✓ | ✓ | ✓ |
| See members and open invitations | ✓ | ✓ | ✓ |
| Create a project; rotate a write key | | ✓ | ✓ |
| Delete a project | | | ✓ |
| Invite people; change roles; remove members | | | ✓ |
| Add and verify domains | | | ✓ |
| Rename or delete the account | | | ✓ |

Billing will be admin-only too when it arrives. Until then every account is on the free trial.

Seeing the write key is not a privilege worth guarding: it is [public by
design](/guide/projects#the-write-key), and anyone with your extension installed can read it.

An account always has at least one admin. The last admin cannot leave, be removed, or be
demoted until someone else is made an admin.

## Inviting someone

Under **Account → Members**, an admin chooses **Invite someone**, then enters an email address and a
role. Read is the default, because it is the safest thing to hand out by mistake.

Inviting waits until your own email address is confirmed. Until then the dashboard says so, with
a button that sends a new confirmation link.

AnalyticsTrend emails the invitation to that address, naming the account, the role and you,
and a reply to it comes to you. The screen says whether the email went out, and shows the link
once either way, so you can send it yourself if the email lands in spam. The link:

- works once, for 7 days;
- works only for the address it was made for;
- stops working the moment you choose **Revoke**.

**Renew link** and **Revoke** are in each open invitation's menu, at the end of its row.
**Renew link** makes a new link with a new 7 days, emails it, and stops the old one working.

To keep invitations from becoming a way to fill a stranger's inbox, AnalyticsTrend emails one
address at most three times a day from an account, an account at most 50 times a day in all,
and all accounts together at most 200 times a day. Past any limit the link is still made and
shown, just not emailed.

If the account is an [organization](/guide/organizations), inviting an address outside its
verified domains asks you to confirm first, and the member is labelled **External**.

## Accepting an invitation

Opening the link shows the account, the role and who sent it.

- **No login yet:** choose a password and you are in. No invite code is needed. A confirmation
  email follows, and inviting others waits for it, because whoever invited you also saw the
  link.
- **Already have a login:** sign in, and the invitation adds the account to the ones you have.
- **Signed in as someone else:** the page says which address the invitation is for. Sign out
  and back in as that address.

## Changing roles and removing members

An admin changes anyone's role with **Edit**, in the menu at the end of their row, and removes them
with **Remove** in the same menu, which asks first. A removed member keeps their login and their
other accounts; they just stop seeing this one. To leave an account yourself, use
**Account → General**.

### Resetting a member's two-factor sign-in

The **Two-factor** column shows each member's two-factor sign-in: **On**, **Not set up yet** for
someone who has not signed in since it arrived, or **Reset on** a date while a reset they asked for
by email waits. For a member who lost their authenticator and their recovery codes, an admin chooses
**Reset two-factor sign-in** from their menu and confirms: the member is signed out everywhere and
sets up a new authenticator at their next sign-in. Their password is still needed, so a reset never
lets anyone else in. A login is one person in every account they belong to, so the reset applies
everywhere they sign in.

When a member asks for a reset by email, every admin of their accounts is emailed, and the reset
waits 7 days. If it does not sound right, choose **Cancel the reset** from their menu. Your own
two-factor sign-in is on **Account → General**. See
[signing in and out](/guide/accounts#signing-in-and-out).

## Access tokens

A personal access token lets an AI assistant read this account's reports through MCP, and, if its
owner chooses, create projects and create and change goals and funnels. Admins can always make one.
Anyone else can once an Admin allows them: on **Account → Members**, the **Access tokens** column
says whether each member may, and **Edit**, in the member's menu, has the **Allow access tokens**
switch.

Turning it off deletes that member's tokens in this account at once, as removing them does. So does changing an Admin to Write or Read; allow them access tokens afterwards so they can make new ones. An
Admin sees every member's tokens on **Account → Access tokens**, and can revoke any of them. A
token never does more than its owner's role: a Read member's token only reads. See
[connect an AI assistant](/guide/connect-ai).
