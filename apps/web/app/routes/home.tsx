import { redirect } from "react-router";
import { localizePath, pagePath, splitLocale } from "../i18n/locales.ts";

// The dashboard has no home page of its own. On analyticstrend.com the
// droplet's proxy sends / and each language's home to the marketing site
// (deasil-org/analytics-trend-web), so this answers only a self-hosted copy,
// or a request that reached the dashboard directly.
export function loader({ request }: { request: Request }) {
    // Signed in, the projects; otherwise signing in, in the page's language.
    const signedIn = /(?:^|;\s*)analyticstrend_session=/.test(request.headers.get("cookie") ?? "");
    return redirect(
        signedIn ? "/projects" : localizePath("/login", splitLocale(pagePath(request.url)).locale),
    );
}
