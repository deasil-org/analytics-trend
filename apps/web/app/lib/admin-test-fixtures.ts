import { expect } from "vitest";
import { ACCOUNT } from "./test-fixtures.ts";

// Shared by the operator pages' tests.

export const OPERATOR = { ...ACCOUNT, me: { ...ACCOUNT.me, isOperator: true } };

export function post(path: string, fields: Record<string, string>): Request {
    const form = new FormData();
    for (const [key, value] of Object.entries(fields)) form.set(key, value);
    return new Request(`http://localhost${path}`, { method: "POST", body: form });
}

// Every operator page answers a non-operator as a missing page does, whether
// the API says 404 (a customer) or 401 (signed out): a customer who guesses
// the URL must not learn an operator surface exists behind it.
export async function expectNotFoundToNonOperators(
    loader: (args: { request: Request; params: Record<string, string> }) => Promise<unknown>,
    url: string,
    params: Record<string, string> = {},
): Promise<void> {
    const original = globalThis.fetch;
    try {
        for (const status of [404, 401]) {
            globalThis.fetch = (async () =>
                new Response(JSON.stringify({ error: "Not found" }), { status })) as typeof fetch;
            const thrown = await loader({ request: new Request(url), params }).catch(
                (error: unknown) => error,
            );
            expect((thrown as Response).status).toBe(404);
        }
    } finally {
        globalThis.fetch = original;
    }
}
