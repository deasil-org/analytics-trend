import { isLocale } from "../i18n/locales.ts";
import { apiFetch } from "../lib/api.ts";

// Where every switcher sends a language choice (one setting
// wins). Signed in, the login's language changes to it; signed out
// there is nothing to change, and the choice lives in the browser alone. It
// never sets a cookie, so the public pages that call it still set none.
//
// A same-origin request only, because a page elsewhere could otherwise change
// a signed-in reader's language by posting a form. Sec-Fetch-Site says so in
// every current browser; one too old to send it still sends Origin.
function sameOrigin(request: Request): boolean {
    const site = request.headers.get("sec-fetch-site");
    if (site) return site === "same-origin";
    const origin = request.headers.get("origin");
    if (!origin) return false;
    try {
        return new URL(origin).host === request.headers.get("host");
    } catch {
        return false;
    }
}

export async function action({ request }: { request: Request }) {
    if (!sameOrigin(request)) return new Response(null, { status: 403 });
    const locale = String((await request.formData()).get("locale") ?? "");
    if (!isLocale(locale)) return new Response(null, { status: 400 });
    if (request.headers.get("cookie")) {
        // Its answer changes nothing here: the page has already moved to the
        // choice, and a login that could not take it is asked again next time.
        await apiFetch(
            "/api/me/locale",
            {
                method: "PUT",
                headers: { "content-type": "application/json" },
                body: JSON.stringify({ locale }),
            },
            request,
        ).catch(() => null);
    }
    return new Response(null, { status: 204 });
}
