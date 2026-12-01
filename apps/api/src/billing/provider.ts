import type { Locale } from "../i18n/locale.ts";
import type { Currency, Interval, PaidPlanId } from "../plans/plans.ts";
import { createFakeProvider } from "./fake.ts";

// The one interface billing talks to, so the provider the
// owner chooses, a merchant of record or Stripe, is one adapter. Card entry,
// invoices, receipts and tax all happen on the provider's own pages.

export type { Interval } from "../plans/plans.ts";

export type BillingEvent = { id: string; accountId: string } & (
    | {
          type: "subscription.active";
          plan: PaidPlanId;
          interval: Interval;
          currency: Currency;
          renewsAt: Date;
          customerId: string;
          subscriptionId: string;
      }
    | { type: "payment.failed" }
    | { type: "subscription.ended"; endedAt: Date }
);

// locale: the login's language, for the provider's own pages. A Stripe adapter passes it to Checkout and
// the customer portal as their locale, and sets preferred_locales: [locale] on
// the customer, so Stripe's receipts and invoices follow it too.
export type CheckoutInput = {
    accountId: string;
    accountName: string;
    email: string;
    plan: PaidPlanId;
    interval: Interval;
    currency: Currency;
    returnUrl: string;
    locale: Locale;
};

export type BillingProvider = {
    name: string;
    checkout(input: CheckoutInput): Promise<string>;
    portal(input: {
        accountId: string;
        customerId: string;
        returnUrl: string;
        locale: Locale;
    }): Promise<string>;
    // A verified event, or null for a delivery whose signature does not check.
    webhook(
        rawBody: string,
        headers: Record<string, string | string[] | undefined>,
    ): Promise<BillingEvent | null>;
};

const DEFAULT_API_URL = "http://localhost:8000";

export function providerFrom(env: NodeJS.ProcessEnv): BillingProvider | null {
    const name = env.BILLING_PROVIDER?.trim();
    if (!name) return null;
    if (name === "fake") {
        if (env.NODE_ENV === "production")
            throw new Error("The fake billing provider is for development only");
        return createFakeProvider({
            secret: env.BILLING_WEBHOOK_SECRET || "fake-secret",
            apiUrl: env.API_URL || DEFAULT_API_URL,
        });
    }
    throw new Error(`Unknown BILLING_PROVIDER "${name}"`);
}
