import { type RouteConfig, index, route } from "@react-router/dev/routes";
import { LOCALES } from "./i18n/locales.ts";
import { DEMO_SCREENS, LOCALIZED_ROUTES } from "./i18n/public-routes.ts";
import { pluginRoutes } from "./plugin-routes.ts";

export default [
    index("routes/home.tsx"),
    route("demo", "routes/demo.tsx"),
    route("signup", "routes/signup.tsx"),
    route("login", "routes/login.tsx"),
    route("login/code", "routes/login-code.tsx"),
    // Where a signed-in person approves an app's connection.
    route("oauth/authorize", "routes/oauth-authorize.tsx"),
    route("login/setup", "routes/login-setup.tsx"),
    route("login/lost", "routes/login-lost.tsx"),
    route("two-factor-reset/:token", "routes/two-factor-reset.tsx"),
    route("forgot-password", "routes/forgot-password.tsx"),
    route("reset-password", "routes/reset-password.tsx"),
    route("logout", "routes/logout.tsx"),
    // A resource route: where every switcher sends a language choice.
    route("language", "routes/language.ts"),
    route("projects", "routes/projects.tsx"),
    route("projects/new", "routes/project-new.tsx"),
    route("accounts/new", "routes/account-new.tsx"),
    route("switch-account", "routes/switch-account.tsx"),
    route("account", "routes/account-general.tsx"),
    route("account/usage", "routes/account-usage.tsx"),
    route("account/billing", "routes/account-billing.tsx"),
    route("account/members", "routes/account-members.tsx"),
    route("account/members/invite", "routes/account-member-invite.tsx"),
    route("account/members/:userId/edit", "routes/account-member-edit.tsx"),
    route("account/domains", "routes/account-domains.tsx"),
    route("account/domains/new", "routes/account-domain-new.tsx"),
    route("account/notifications", "routes/account-notifications.tsx"),
    route("account/tokens", "routes/account-tokens.tsx"),
    // Each account list's "new" is a page of its own.
    route("account/tokens/new", "routes/account-token-new.tsx"),
    route("unsubscribe/:token", "routes/unsubscribe.tsx"),
    route("invitations/:token", "routes/invitation.tsx"),
    // Where Webflow sends someone adding the script from our app.
    route("webflow", "routes/webflow.tsx"),
    route("confirm-email", "routes/confirm-email-resend.tsx"),
    route("confirm-email/:token", "routes/confirm-email.tsx"),
    route("projects/:projectId", "routes/overview.tsx"),
    route("projects/:projectId/pages", "routes/pages.tsx"),
    route("projects/:projectId/sources", "routes/sources.tsx"),
    route("projects/:projectId/referrals", "routes/referrals.tsx"),
    route("projects/:projectId/goals", "routes/goals.tsx"),
    // A goal is added and changed on a page of its own.
    route("projects/:projectId/goals/new", "routes/goal-new.tsx"),
    route("projects/:projectId/goals/:goalId/edit", "routes/goal-edit.tsx"),
    route("projects/:projectId/funnels", "routes/funnels.tsx"),
    route("projects/:projectId/funnels/new", "routes/funnel-new.tsx"),
    route("projects/:projectId/funnels/:funnelId/edit", "routes/funnel-edit.tsx"),
    route("projects/:projectId/journeys", "routes/journeys.tsx"),
    route("projects/:projectId/events", "routes/events.tsx"),
    route("projects/:projectId/locations", "routes/locations.tsx"),
    route("projects/:projectId/devices", "routes/devices.tsx"),
    route("projects/:projectId/versions", "routes/versions.tsx"),
    route("projects/:projectId/screens", "routes/screens.tsx"),
    route("projects/:projectId/retention", "routes/retention.tsx"),
    route("projects/:projectId/setup", "routes/setup.tsx"),
    route("projects/:projectId/settings", "routes/settings.tsx"),
    route("projects/:projectId/settings/events.csv", "routes/settings.events.csv.ts"),
    // Importing history, and where Google returns to.
    route("projects/:projectId/import", "routes/import.tsx"),
    route("import/google", "routes/import-google.ts"),
    // Each report table as a CSV.
    route("projects/:projectId/pages.csv", "routes/pages.csv.ts"),
    route("projects/:projectId/sources.csv", "routes/sources.csv.ts"),
    route("projects/:projectId/referrals.csv", "routes/referrals.csv.ts"),
    route("projects/:projectId/locations.csv", "routes/locations.csv.ts"),
    route("projects/:projectId/devices.csv", "routes/devices.csv.ts"),
    route("projects/:projectId/versions.csv", "routes/versions.csv.ts"),
    route("projects/:projectId/screens.csv", "routes/screens.csv.ts"),
    route("projects/:projectId/events.csv", "routes/events.csv.ts"),
    route("projects/:projectId/goals.csv", "routes/goals.csv.ts"),
    route("projects/:projectId/retention.csv", "routes/retention.csv.ts"),
    route("projects/:projectId/funnels.csv", "routes/funnels.csv.ts"),
    route("projects/:projectId/journeys.csv", "routes/journeys.csv.ts"),
    // The dashboard's first, unscoped URLs, forwarded so old links keep working.
    route("overview", "routes/legacy-redirect.tsx", { id: "legacy-overview" }),
    route("events", "routes/legacy-redirect.tsx", { id: "legacy-events" }),
    route("retention", "routes/legacy-redirect.tsx", { id: "legacy-retention" }),
    route("settings", "routes/legacy-redirect.tsx", { id: "legacy-settings" }),
    route("admin", "routes/admin.tsx"),
    route("admin/logins/:userId", "routes/admin-login.tsx"),
    route("admin/accounts", "routes/admin-accounts.tsx"),
    route("admin/accounts/:accountId/plan", "routes/admin-account-plan.tsx"),
    route("admin/invitations", "routes/admin-invitations.tsx"),
    route("admin/domains", "routes/admin-domains.tsx"),
    route("admin/domains/:accountId/decline", "routes/admin-domain-decline.tsx"),
    route("admin/protected-domains", "routes/admin-protected-domains.tsx"),
    route("admin/protected-domains/new", "routes/admin-protected-domain-new.tsx"),
    route("admin/invite-codes", "routes/admin-invite-codes.tsx"),
    route("admin/invite-codes/new", "routes/admin-invite-codes-new.tsx"),
    // The public pages again under /fr, /es, /pt and /de, from the same modules,
    // each language with its own 404. English keeps the
    // unprefixed addresses above, so none of them moves.
    ...LOCALES.filter((locale) => locale !== "en").flatMap((locale) => [
        ...LOCALIZED_ROUTES.map(({ path, file }) =>
            route(path ? `${locale}/${path}` : locale, file, { id: `${locale}/${file}` }),
        ),
        // The demo, whose screens are the dashboard's own modules.
        route(`${locale}/demo`, "routes/demo.tsx", { id: `${locale}/routes/demo.tsx` }),
        ...DEMO_SCREENS.map((path) => {
            const screen = path.split("/")[2] ?? "overview";
            return route(`${locale}/${path}`, `routes/${screen}.tsx`, {
                id: `${locale}/routes/${screen}.tsx`,
            });
        }),
        route(`${locale}/*`, "routes/not-found.tsx", { id: `${locale}/not-found` }),
    ]),
    // The plug-ins' pages (plugin-routes.ts), none in the public repository.
    ...pluginRoutes.map(({ path, file, id }) => route(path, file, { id })),
    // Last, so it answers only what nothing above does.
    route("*", "routes/not-found.tsx"),
] satisfies RouteConfig;
