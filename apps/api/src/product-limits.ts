// The bounds on what an account can set up, in one module that imports
// nothing, so the dashboard and the docs' tests can read the numbers without
// loading the server. The modules that enforce them import them from here.

export const MAX_GOALS = 20;
export const MAX_FUNNELS = 10;
export const MIN_FUNNEL_STEPS = 2;
export const MAX_FUNNEL_STEPS = 8;
// Personal access tokens, for each person in each account.
export const MAX_TOKENS = 10;

// The currencies a goal's revenue can be in: one
// per goal, summed as sent, never converted.
export const REVENUE_CURRENCIES = [
    "USD",
    "CAD",
    "EUR",
    "GBP",
    "AUD",
    "NZD",
    "CHF",
    "JPY",
    "BRL",
    "MXN",
    "INR",
    "SEK",
    "NOK",
    "DKK",
    "PLN",
] as const;
export type RevenueCurrency = (typeof REVENUE_CURRENCIES)[number];
