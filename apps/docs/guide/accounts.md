---
description: Signing up, signing in, and how logins, accounts and projects fit together in AnalyticsTrend.
---

# Your account

AnalyticsTrend keeps three things apart:

- A **login** is you: an email address and a password.
- An **account** is who owns the data: a company, a team, or just you. It has projects and
  members.
- A **project** is one thing you measure: a website or a browser extension. It belongs to one
  account.

One login can belong to several accounts, with a different [role](/guide/members-and-roles) in
each. The freelance developer who instruments three clients' extensions has one login and three
accounts, and never sees one client's numbers while working in another's.

## Signing up

Anyone can sign up on analyticstrend.com. You choose an email address, a password of at least
12 characters, and a name for your first account. You become that account's admin.

A confirmation email follows. Until you open its link and choose **Confirm**, you can use
everything except inviting people. If it does not arrive, the dashboard offers to send another:
two more in a day, three counting the first.

Someone invited to an existing account signs up through the [invitation
link](/guide/members-and-roles#accepting-an-invitation), which creates their login as they join.
A confirmation email follows for them too, because whoever sent the invitation also saw the link.

## Signing in and out

Every login signs in with its password and a 6-digit code from an authenticator app, such as
Google Authenticator, 1Password or Authy. You set it up when you sign up or accept an
invitation; a login made before two-factor sign-in arrived sets it up at its next sign-in. Setup
shows a QR code and the same key as text, so an app or a password manager can take either, then
ten **recovery codes**: keep them somewhere safe, because each signs you in once if you lose the
app. A password manager that holds the key can fill the code, and the form sends itself.

Ticking **Trust this browser for 30 days** lets that browser skip the code until then. Changing
your password, moving to a new authenticator or choosing **Forget trusted browsers** on
**Account → General** ends that trust everywhere. Leave it unticked on a shared computer.

On **Account → General**, the **Two-factor sign-in** panel shows how many recovery codes are
left, makes new ones, and moves you to a new authenticator; each asks for a current code.
Two-factor sign-in cannot be turned off.

**Lost your authenticator?** Use a recovery code. If those are gone too, an Admin of your
account can reset it from **Members**, and you set it up again at your next sign-in. Without an
Admin to ask, choose **Lost your authenticator?** after your password: we email you a link, and
once you confirm it, two-factor sign-in is removed after 7 days. Every Admin of your accounts is
told and can cancel it, and so can you, by signing in with a code. The wait is what stops
someone who has only your password and your inbox. If you can no longer get into your email
either, recover your email address first.

A session lasts 24 hours from signing in, however much it is used. After 10 wrong passwords for
one email, or 30 from one address, signing in waits 15 minutes.

If you forget your password, choose **Forgot password** on the sign-in page. The email holds a
link that works once, for an hour. At most three links are sent to one address in an hour, and
the page answers the same way whether or not the address has a login, so it cannot be used to
find out who does.

Setting a new password this way signs out every session that signed in with the old one, which
also makes it the way to cut off a laptop you have lost.

## Working in several accounts

The account you are working in is named at the top of the sidebar. Choose it to switch to
another one, or to create a new account. An account with a verified email domain is marked
**Organization** there; see [organizations and domains](/guide/organizations).

A new account starts empty, with you as its admin. On an install where signup is by invite
code, creating one needs a code too.

A link to a project opens in that project's account, so a link a colleague sends you works
even if you were working in another account, as long as you are a member of theirs.

## Email notifications

Three emails can bring news about your projects to you, each chosen by you for each account you
belong to, on **Account → Notifications**:

- **The weekly report.** A short summary of every project you see in the account, on Monday mornings in
  the account's time zone: visitors or users against the week before, events and the top three,
  installs and uninstalls for an extension, top sources for a website, and a link to each
  project. It is off until you turn it on, and the projects page offers it.
- **The no-events alert.** An email when a project that was receiving events stops for 24 hours,
  which usually means a release broke sending, and another when events arrive again. It is on
  for admins and members with the Write role, and off for readers, until you choose.
- **The traffic-spike alert.** An email the day a project's visitors, or users, reach twice its
  usual day over the last four weeks, and at least 100, checked every hour in UTC days. For a
  website it says where they came from and where they landed. At most one a day for each
  project, and none for a project with less than a week of history. On for admins and Write
  members, off for readers, until you choose.

All three go only to a confirmed address, and contain counts and project names, nothing about the
people your projects measure. Every one has a link that turns that email off for that account,
without signing in, and mail apps that show their own Unsubscribe button use the same link.

## Renaming, leaving and deleting

These live under **Account → General**.

- **Rename** the account. Admin only. Members see the new name at once.
- **Leave** the account. Anyone can, except the last admin, who has to make someone else an
  admin first. An account never goes without one.
- **Delete** the account. Admin only, and you type its name to confirm. Every project goes with
  it, with all of their events and history. Members keep their logins and their other
  accounts. Each admin is emailed once it is gone. This cannot be undone.

## What AnalyticsTrend keeps about you

Your email address, a hash of your password, your authenticator's key, encrypted, your
recovery codes, hashed, which accounts you belong to, and the language you read the dashboard
and its emails in. Nothing about
the people your projects measure identifies them; see [what it
collects](/guide/what-is-analyticstrend#what-it-collects).
