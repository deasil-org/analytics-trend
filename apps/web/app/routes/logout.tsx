import { redirect } from "react-router";
import { apiFetch } from "../lib/api.ts";
import { safeNext } from "../lib/url.ts";

// Action only. The API clears the session by answering with an expired
// cookie, and that header has to reach the browser, which only happens if this
// server passes it on.
export async function action({ request }: { request: Request }) {
    // Read before the API call: an invitation page signs someone out and wants
    // them back on the invitation, not on the login form.
    const next = safeNext(String((await request.formData()).get("next") ?? "")) ?? "/login";
    const response = await apiFetch("/api/logout", { method: "POST" }, request);
    const setCookie = response.headers.get("set-cookie");
    return redirect(next, setCookie ? { headers: { "set-cookie": setCookie } } : undefined);
}

// A GET lands here from a bookmark or a typed URL. Signing out on a GET would
// let any page that embeds the address sign someone out, so it just goes home.
export async function loader() {
    return redirect("/projects");
}
