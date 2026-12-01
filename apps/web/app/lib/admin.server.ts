import { apiFetch } from "./api.ts";

// Every operator page answers a non-operator exactly as a missing page does:
// the API's 404 (a customer) or 401 (signed out) becomes the browser's 404,
// so nobody learns an operator surface exists.
// Called before anything else a loader does, so a non-operator never gets as
// far as the dashboard shell.
export async function operatorJson<T>(path: string, request: Request): Promise<T> {
    const response = await apiFetch(path, {}, request);
    if (response.status === 401 || response.status === 404)
        throw new Response("Not found", { status: 404 });
    if (!response.ok) throw new Error(`Operator API responded ${response.status} for ${path}`);
    return (await response.json()) as T;
}

// A JSON body for an operator API call.
export function jsonBody(body: unknown): RequestInit {
    return { headers: { "content-type": "application/json" }, body: JSON.stringify(body) };
}

// The API's own words for a refusal, or the fallback.
export async function errorOf(response: Response, fallback: string): Promise<string> {
    const body = (await response.json().catch(() => ({}))) as { error?: string };
    return body.error ?? fallback;
}

/** Approves a domain request, or declines it with the reason its admin will read. */
export async function reviewDomain(
    request: Request,
    intent: "approve" | "reject",
    accountId: string,
    domain: string,
    reason?: FormDataEntryValue | null,
): Promise<{ ok: true } | { ok: false; error: string }> {
    const response = await apiFetch(
        `/api/admin/domains/${encodeURIComponent(accountId)}/${encodeURIComponent(domain)}/${intent}`,
        { method: "POST", ...(intent === "reject" ? jsonBody({ reason }) : {}) },
        request,
    );
    if (!response.ok)
        return { ok: false, error: await errorOf(response, `${domain} could not be reviewed.`) };
    return { ok: true };
}
