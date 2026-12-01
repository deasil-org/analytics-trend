import type { Role } from "./accounts/access.ts";

// Who may call a route:
// - a Role: a member of the account the route acts on, at that role or above;
// - "self": acts only on the caller (/api/me, switching account);
// - "admin-or-self": an admin, or the member the route names;
// - "public": no session;
// - "operator": an AnalyticsTrend operator, and a 404 for anyone else;
// - "tokens": a member an Admin allowed access tokens, or an Admin, each acting
//   on their own tokens and an Admin on everyone's.
export type RouteRule = Role | "self" | "admin-or-self" | "public" | "operator" | "tokens";

// Every /api route the app registers, and who may call it. route-rules.test.ts
// fails the build when a registered route is missing, so a new route cannot
// ship without somebody deciding who may call it. The handlers
// enforce the rule; this table is what makes forgetting to write one visible.
export const ROUTE_RULES: Record<string, RouteRule> = {
    // Which edition, demo, brand and integrations this server has.
    "GET /api/site": "public",
    // A self-hosted copy's logo files.
    "GET /api/brand/logo": "public",
    "GET /api/brand/logo-dark": "public",
    // The prices, for the marketing site.
    "GET /api/plans": "public",
    "GET /api/signup": "public",
    "POST /api/signup": "public",
    "GET /api/email-confirmation/:token": "public",
    "POST /api/email-confirmation/:token": "public",
    "POST /api/email-confirmation": "self",
    "POST /api/login": "public",
    // A pending sign-in only, never a session.
    "GET /api/login/pending": "public",
    "POST /api/login/code": "public",
    "GET /api/login/setup": "public",
    "POST /api/login/setup": "public",
    // Your own second factor.
    "GET /api/two-factor": "self",
    "POST /api/two-factor/recovery-codes": "self",
    "POST /api/two-factor/move": "self",
    "POST /api/two-factor/move/confirm": "self",
    "POST /api/two-factor/forget-browsers": "self",
    // A lost authenticator: from a pending sign-in, then the emailed link.
    "POST /api/login/lost": "public",
    "GET /api/two-factor-reset/:token": "public",
    "POST /api/two-factor-reset/:token": "public",
    "POST /api/accounts/:id/members/:userId/two-factor-reset": "admin",
    "DELETE /api/accounts/:id/members/:userId/two-factor-reset": "admin",
    "POST /api/admin/logins/:id/two-factor-reset": "operator",
    "POST /api/logout": "public",
    // Our Webflow app: no AnalyticsTrend sign-in, a connection in the session
    // and a pasted write key.
    "POST /api/webflow/callback": "public",
    "GET /api/webflow/connection": "public",
    "POST /api/webflow/connection/install": "public",
    "POST /api/webflow/connection/remove": "public",
    "POST /api/password-reset": "public",
    "POST /api/password-reset/confirm": "public",
    "GET /api/me": "self",
    "PUT /api/me/product-news": "self",
    "GET /api/me/locale": "self",
    "PUT /api/me/locale": "self",
    "DELETE /api/me": "self",
    "POST /api/session/account": "self",
    "POST /api/accounts": "self",
    "PATCH /api/accounts/:id": "admin",
    "DELETE /api/accounts/:id": "admin",
    "GET /api/accounts/:id/notifications": "read",
    "PUT /api/accounts/:id/notifications": "read",
    "GET /api/unsubscribe": "public",
    "POST /api/unsubscribe": "public",
    "GET /api/accounts/:id/usage": "read",
    "GET /api/accounts/:id/billing": "admin",
    "POST /api/accounts/:id/billing/checkout": "admin",
    "POST /api/accounts/:id/billing/portal": "admin",
    // The provider's deliveries, checked by their signature, and the fake
    // provider's own pages, a 404 unless it is the provider.
    "POST /api/billing/webhook": "public",
    "GET /api/billing/fake/checkout": "public",
    "POST /api/billing/fake/pay": "public",
    "GET /api/billing/fake/portal": "public",
    "POST /api/billing/fake/cancel": "public",
    "GET /api/accounts/:id/members": "read",
    "PATCH /api/accounts/:id/members/:userId": "admin",
    "DELETE /api/accounts/:id/members/:userId": "admin-or-self",
    "GET /api/accounts/:id/tokens": "read",
    "POST /api/accounts/:id/tokens": "tokens",
    "DELETE /api/accounts/:id/tokens/:tokenId": "tokens",
    // Approving an app that asked to connect, for the signed-in person only;
    // the account they choose is checked as making a token is.
    "GET /api/oauth/authorize": "self",
    "POST /api/oauth/authorize": "self",
    "GET /api/invitations/:token": "public",
    "POST /api/invitations/:token/signup": "public",
    "POST /api/invitations/:token/accept": "self",
    "POST /api/accounts/:id/invitations": "admin",
    "POST /api/accounts/:id/invitations/:invitationId/renew": "admin",
    "DELETE /api/accounts/:id/invitations/:invitationId": "admin",
    "GET /api/accounts/:id/domains": "admin",
    "POST /api/accounts/:id/domains": "admin",
    "POST /api/accounts/:id/domains/:domain/check": "admin",
    "POST /api/accounts/:id/domains/:domain/request": "admin",
    "DELETE /api/accounts/:id/domains/:domain": "admin",

    "GET /api/projects": "read",
    "POST /api/projects": "write",
    "PATCH /api/projects/:id": "write",
    "POST /api/projects/:id/rotate-key": "write",
    "DELETE /api/projects/:id": "admin",
    "GET /api/projects/:id/origins": "read",
    "PUT /api/projects/:id/origins": "write",
    "POST /api/projects/:id/origins/allow": "write",
    "GET /api/projects/summary": "read",
    // The public demo: demo projects only.
    "GET /api/demo/projects": "public",
    "GET /api/demo/projects/:id/activity": "public",
    "GET /api/demo/projects/:id/overview": "public",
    "GET /api/demo/projects/:id/breakdown": "public",
    "GET /api/demo/projects/:id/events": "public",
    "GET /api/demo/projects/:id/pages": "public",
    "GET /api/demo/projects/:id/goals": "public",
    "GET /api/demo/projects/:id/goals/report": "public",
    "GET /api/demo/projects/:id/funnels": "public",
    "GET /api/demo/projects/:id/funnels/report": "public",
    "GET /api/demo/projects/:id/journeys": "public",
    "GET /api/demo/projects/:id/versions": "public",
    "GET /api/demo/projects/:id/screens": "public",
    "GET /api/demo/projects/:id/retention": "public",
    "GET /api/demo/projects/:id/sources": "public",
    "GET /api/projects/:id/activity": "read",
    "GET /api/projects/:id/overview": "read",
    "GET /api/projects/:id/breakdown": "read",
    "GET /api/projects/:id/events": "read",
    "GET /api/projects/:id/pages": "read",
    "GET /api/projects/:id/goals": "read",
    "GET /api/projects/:id/goals/report": "read",
    "GET /api/projects/:id/funnels": "read",
    "GET /api/projects/:id/export/events.csv": "admin",
    "GET /api/projects/:id/funnels/report": "read",
    "GET /api/projects/:id/journeys": "read",
    "GET /api/projects/:id/versions": "read",
    "GET /api/projects/:id/screens": "read",
    "POST /api/projects/:id/funnels": "write",
    "PATCH /api/projects/:id/funnels/:funnelId": "write",
    "DELETE /api/projects/:id/funnels/:funnelId": "write",
    "POST /api/projects/:id/goals": "write",
    "PATCH /api/projects/:id/goals/:goalId": "write",
    "DELETE /api/projects/:id/goals/:goalId": "write",
    // Importing history: every member sees the list, an Admin
    // connects, starts and deletes. The Google callback acts on the project its
    // sign-in was started for, which the session holds, and checks Admin again.
    "GET /api/projects/:id/imports": "read",
    "POST /api/projects/:id/imports/google": "admin",
    "POST /api/imports/google/callback": "admin",
    "GET /api/projects/:id/imports/:importId/properties": "admin",
    "GET /api/projects/:id/imports/:importId/hostnames": "admin",
    "POST /api/projects/:id/imports/fathom": "admin",
    "POST /api/projects/:id/imports/:importId/start": "admin",
    "POST /api/projects/:id/imports/plausible": "admin",
    "DELETE /api/projects/:id/imports/:importId": "admin",
    "GET /api/projects/:id/retention": "read",
    "GET /api/projects/:id/sources": "read",

    "GET /api/admin/accounts": "operator",
    "POST /api/admin/accounts/:id/plan": "operator",
    "GET /api/admin/billing": "operator",
    "POST /api/admin/billing/open": "operator",
    "GET /api/admin/logins": "operator",
    "GET /api/admin/logins/:id": "operator",
    "POST /api/admin/logins/:id/confirmation": "operator",
    "POST /api/admin/logins/:id/reset": "operator",
    "DELETE /api/admin/logins/:id": "operator",
    "GET /api/admin/invitations": "operator",
    "POST /api/admin/invitations/:id/resend": "operator",
    "GET /api/admin/domains": "operator",
    "POST /api/admin/domains/:accountId/:domain/approve": "operator",
    "POST /api/admin/domains/:accountId/:domain/reject": "operator",
    "GET /api/admin/protected-domains": "operator",
    "POST /api/admin/protected-domains": "operator",
    "DELETE /api/admin/protected-domains/:domain": "operator",
    "GET /api/admin/invites": "operator",
    "POST /api/admin/invites": "operator",
    "DELETE /api/admin/invites/:code": "operator",
};
