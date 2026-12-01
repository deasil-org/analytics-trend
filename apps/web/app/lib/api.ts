import { pagePath, splitLocale } from "../i18n/locales.ts";

const API_BASE = process.env.API_BASE_URL ?? "http://localhost:8000";

// Server-side rendering means the browser's cookie never reaches the API on
// its own: this Node process is making the request, not the browser.
// Forwarding it explicitly is what lets a loader see the signed-in user.
export async function apiFetch(
    path: string,
    init: RequestInit = {},
    request?: Request,
): Promise<Response> {
    const headers = new Headers(init.headers);
    const cookie = request?.headers.get("cookie");
    if (cookie) headers.set("cookie", cookie);
    // The page's language, so the API answers the errors a person reads in it.
    // The page's address decides, not the browser's
    // own list: a French browser on the English page reads English.
    if (request) headers.set("accept-language", splitLocale(pagePath(request.url)).locale);

    return fetch(`${API_BASE}${path}`, { ...init, headers });
}

// The API's cookies, each passed on to the browser as its own header. One
// answer can set two, the session and a trusted browser,
// and headers.get("set-cookie") would join them into one broken line.
export function forwardCookies(response: Response, headers: Headers = new Headers()): Headers {
    for (const cookie of response.headers.getSetCookie()) headers.append("set-cookie", cookie);
    return headers;
}

// The API answers 503 only when the public demo has more requests than it lets
// at the database (its demo/gate.ts). Passed on as the same 503, so a visitor
// is told to try again in a moment and a crawler is told when, rather than
// either being shown a server error. With no answer at all (an API that could
// not be reached), half a minute is said.
export function busy(response?: Response | null): Response {
    return new Response("The demo is busy. Try again in a moment.", {
        status: 503,
        headers: { "retry-after": response?.headers.get("retry-after") ?? "30" },
    });
}

/**
 * For a loader that reads several answers at once: a busy one is passed on as
 * busy() is, and any other failure is an error naming every answer's status,
 * "-" for one not asked for. Answers left out (null or undefined) are skipped.
 */
export function ensureOk(label: string, ...responses: (Response | null | undefined)[]): void {
    const busyAnswer = responses.find((response) => response?.status === 503);
    if (busyAnswer) throw busy(busyAnswer);
    if (responses.every((response) => !response || response.ok)) return;
    throw new Error(
        `${label} responded ${responses.map((response) => response?.status ?? "-").join("/")}`,
    );
}

export async function apiJson<T>(
    path: string,
    init: RequestInit = {},
    request?: Request,
): Promise<T> {
    const response = await apiFetch(path, init, request);
    if (response.status === 503) throw busy(response);
    if (!response.ok) throw new Error(`${path} responded ${response.status}`);
    return (await response.json()) as T;
}
