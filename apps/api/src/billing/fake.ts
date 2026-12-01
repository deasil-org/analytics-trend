import { createHmac, timingSafeEqual } from "node:crypto";
import type { BillingEvent, BillingProvider } from "./provider.ts";

// A stand-in provider for development and tests: its
// checkout and portal are plain pages of the API's own (billing/routes.ts)
// that send the webhooks a real provider would, so every flow can be tried
// before a provider exists. providerFrom refuses it in production.

export function signFake(body: string, secret: string): string {
    return createHmac("sha256", secret).update(body).digest("hex");
}

function sameSignature(given: string | undefined, expected: string): boolean {
    if (!given || given.length !== expected.length) return false;
    return timingSafeEqual(Buffer.from(given), Buffer.from(expected));
}

export function fakeEvent(event: BillingEvent): string {
    return JSON.stringify(event);
}

function parseEvent(body: string): BillingEvent | null {
    try {
        const event = JSON.parse(body) as BillingEvent & { renewsAt?: string; endedAt?: string };
        if (event.type === "subscription.active")
            return { ...event, renewsAt: new Date(event.renewsAt as unknown as string) };
        if (event.type === "subscription.ended")
            return { ...event, endedAt: new Date(event.endedAt as unknown as string) };
        return event;
    } catch {
        return null;
    }
}

// The checkout and portal links carry their fields and a signature over them,
// so the fake's pages act only on what the API itself handed out.
export function signedQuery(fields: Record<string, string>, secret: string): string {
    const params = new URLSearchParams(
        Object.entries(fields).sort(([a], [b]) => a.localeCompare(b)),
    );
    params.set("sig", signFake(params.toString(), secret));
    return params.toString();
}

export function verifyQuery(
    query: Record<string, unknown>,
    secret: string,
): Record<string, string> | null {
    const fields = Object.fromEntries(
        Object.entries(query).filter(
            (entry): entry is [string, string] =>
                entry[0] !== "sig" && typeof entry[1] === "string",
        ),
    );
    const params = new URLSearchParams(
        Object.entries(fields).sort(([a], [b]) => a.localeCompare(b)),
    );
    return sameSignature(
        typeof query.sig === "string" ? query.sig : undefined,
        signFake(params.toString(), secret),
    )
        ? fields
        : null;
}

export function createFakeProvider(options: {
    secret: string;
    apiUrl: string;
}): BillingProvider & { secret: string } {
    const base = options.apiUrl.replace(/\/+$/, "");
    return {
        name: "fake",
        secret: options.secret,
        async checkout(input) {
            const query = signedQuery(
                {
                    accountId: input.accountId,
                    plan: input.plan,
                    interval: input.interval,
                    currency: input.currency,
                    returnUrl: input.returnUrl,
                    locale: input.locale,
                },
                options.secret,
            );
            return `${base}/api/billing/fake/checkout?${query}`;
        },
        async portal(input) {
            const query = signedQuery(
                {
                    accountId: input.accountId,
                    customerId: input.customerId,
                    returnUrl: input.returnUrl,
                    locale: input.locale,
                },
                options.secret,
            );
            return `${base}/api/billing/fake/portal?${query}`;
        },
        async webhook(rawBody, headers) {
            const given = headers["x-fake-signature"];
            if (
                !sameSignature(
                    typeof given === "string" ? given : undefined,
                    signFake(rawBody, options.secret),
                )
            )
                return null;
            return parseEvent(rawBody);
        },
    };
}
