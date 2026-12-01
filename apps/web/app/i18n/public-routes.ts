// The public pages that exist in every language. routes.ts repeats each under /fr, /es, /pt and /de, and a
// page links to another language's copy only when it is listed here, so a
// French page never sends anyone to a /fr address that is a 404.
//
export const LOCALIZED_ROUTES = [
    { path: "", file: "routes/home.tsx" },
    { path: "signup", file: "routes/signup.tsx" },
    { path: "login", file: "routes/login.tsx" },
    { path: "login/code", file: "routes/login-code.tsx" },
    { path: "login/setup", file: "routes/login-setup.tsx" },
    { path: "login/lost", file: "routes/login-lost.tsx" },
    { path: "forgot-password", file: "routes/forgot-password.tsx" },
    { path: "reset-password", file: "routes/reset-password.tsx" },
    { path: "two-factor-reset/:token", file: "routes/two-factor-reset.tsx" },
    // The pages emails link to, in their recipient's language.
    { path: "confirm-email", file: "routes/confirm-email-resend.tsx" },
    { path: "confirm-email/:token", file: "routes/confirm-email.tsx" },
    { path: "unsubscribe/:token", file: "routes/unsubscribe.tsx" },
    { path: "invitations/:token", file: "routes/invitation.tsx" },
    // Our Webflow app's page, in the language its reader switches to.
    { path: "webflow", file: "routes/webflow.tsx" },
] as const;

// The marketing site's pages, which analyticstrend.com serves in every
// language from deasil-org/analytics-trend-web, not from here. Listed so the
// dashboard's links to them (the terms beside signing up, the menu of an
// error page) keep the reader's language.
export const SITE_PATHS = [
    "/pricing",
    "/terms",
    "/privacy",
    "/dpa",
    "/refunds",
    "/tools/store-disclosure",
] as const;

export const LOCALIZED_PATHS: readonly string[] = [
    ...LOCALIZED_ROUTES.map(({ path }) => (path ? `/${path}` : "/")),
    ...SITE_PATHS,
];

const patterns = LOCALIZED_PATHS.map((path) => new RegExp(`^${path.replace(/:\w+/g, "[^/]+")}$`));

/** Whether an English path has a page in every language. */
export function hasAlternates(path: string): boolean {
    const bare = path.split(/[?#]/)[0]!;
    return patterns.some((pattern) => pattern.test(bare));
}

// The project screens the demo opens, which the demo shows in
// every language under /fr, /es, /pt and /de. Not
// alternates: the demo stays out of every sitemap and hreflang set, and a
// signed-in project screen follows its login, never an address.
export const DEMO_SCREENS = [
    "projects/:projectId",
    ...[
        "pages",
        "sources",
        "referrals",
        "goals",
        "funnels",
        "journeys",
        "events",
        "locations",
        "devices",
        "versions",
        "screens",
        "retention",
    ].map((screen) => `projects/:projectId/${screen}`),
] as const;

const demoPatterns = DEMO_SCREENS.map((path) => new RegExp(`^/${path.replace(/:\w+/g, "[^/]+")}$`));

/** Whether an English path is one of the demo's screens. */
export function isDemoPath(path: string): boolean {
    const bare = path.split(/[?#]/)[0]!;
    return demoPatterns.some((pattern) => pattern.test(bare));
}
