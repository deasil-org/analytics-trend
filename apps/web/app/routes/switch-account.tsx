import { redirect } from "react-router";
import { apiFetch } from "../lib/api.ts";

// Action only. The API records the choice in the session cookie, and that
// header has to reach the browser, which only happens if this server passes
// it on.
export async function action({ request }: { request: Request }) {
    const form = await request.formData();
    const response = await apiFetch(
        "/api/session/account",
        {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ accountId: form.get("accountId") }),
        },
        request,
    );
    const setCookie = response.headers.get("set-cookie");
    return redirect("/projects", setCookie ? { headers: { "set-cookie": setCookie } } : undefined);
}

// A GET lands here from a bookmark or a typed URL. Switching on a GET would
// let any page that embeds the address change what someone is looking at.
export async function loader() {
    return redirect("/projects");
}
