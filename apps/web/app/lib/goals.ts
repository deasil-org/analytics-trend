import type { Translator } from "../i18n/react.tsx";
import type { Locale } from "../i18n/locales.ts";
import type { Bucket, Point } from "../charts/states.ts";
import { atLeast, type ProjectContext } from "./dashboard.ts";
import type { Filter } from "./scope.ts";

// Goals as the API shows them.

export type Goal = {
    id: string;
    name: string;
    kind: "event" | "page" | "screen";
    eventName: string | null;
    propertyKey: string | null;
    propertyValue: string | null;
    path: string | null;
    // An app's screen goal: the screen, or a prefix ending in *.
    screen?: string | null;
    // Revenue: the property summed, and its currency.
    revenueKey?: string | null;
    revenueCurrency?: string | null;
    // Still being counted from the last 90 days.
    filling: boolean;
};

/** What GET /api/projects/:id/goals/report answers with. */
export type GoalsReport = {
    // Imported history was left out under a filter.
    importedHidden?: boolean;
    scope: {
        from: string;
        to: string;
        previous: { from: string; to: string } | null;
        filters: Filter[];
    };
    goals: {
        id: string;
        name: string;
        completions: number;
        conversions: number;
        conversionRate: number | null;
        previousConversions: number | null;
        filling: boolean;
        // A goal with revenue only; each null under 5 conversions.
        revenue?: number | null;
        previousRevenue?: number | null;
        currency?: string;
    }[];
    // One line per goal id.
    series: { bucket: Bucket; lines: { value: string; points: Point[] }[] };
    goalFrom: string | null;
};

/** A goal's rule in words, as the Goals page lists it. */
export function goalRuleText(
    goal: Pick<
        Goal,
        | "kind"
        | "eventName"
        | "propertyKey"
        | "propertyValue"
        | "path"
        | "screen"
        | "revenueKey"
        | "revenueCurrency"
    >,
    t: Translator<"analyses">,
): string {
    if (goal.kind === "screen") {
        const screen = goal.screen ?? "";
        return screen.endsWith("*")
            ? t("ruleScreenPrefix", { screen: screen.slice(0, -1) })
            : t("ruleScreen", { screen });
    }
    if (goal.kind === "page") {
        const path = goal.path ?? "/";
        return path.endsWith("*") ? t("rulePageTree", { path }) : t("rulePage", { path });
    }
    const event = goal.eventName ?? "";
    const where = goal.propertyKey && goal.propertyValue;
    const revenue = goal.revenueKey && goal.revenueCurrency;
    const params = {
        event,
        key: goal.propertyKey ?? "",
        value: goal.propertyValue ?? "",
        revenue: goal.revenueKey ?? "",
        currency: goal.revenueCurrency ?? "",
    };
    if (where && revenue) return t("ruleEventWhereRevenue", params);
    if (where) return t("ruleEventWhere", params);
    if (revenue) return t("ruleEventRevenue", params);
    return t("ruleEvent", params);
}

/** An amount in a goal's currency, as the reports show it: $1,234.50, €980.00. */
export function formatMoney(amount: number, currency: string, locale: Locale): string {
    return new Intl.NumberFormat(locale, { style: "currency", currency }).format(amount);
}

/** A conversion rate: a dash, not 0%, when there are no visits behind it. */
export function formatRate(rate: number | null, locale: Locale): string {
    return rate === null
        ? "—"
        : new Intl.NumberFormat(locale, {
              style: "percent",
              minimumFractionDigits: 1,
              maximumFractionDigits: 1,
          }).format(rate);
}

/** Write and Admin change goals; nobody changes the demo's. */
export function canChangeGoals(context: Pick<ProjectContext, "demo" | "me">): boolean {
    return !context.demo && atLeast(context.me.account.role, "write");
}

/**
 * A dropdown's value from a form: the key chosen, or "" for its entry that
 * chooses nothing (the library Select's emptyOption), which posts nothing.
 * An address saved while that entry posted "none" still reads as no goal:
 * chosenGoal keeps only the project's own goals.
 */
export function chosenKey(value: FormDataEntryValue | null): string {
    return String(value ?? "").trim();
}

/** A goal's rule as the API takes it, from its form: only the fields its kind uses. */
export function goalRuleBody(form: FormData) {
    const text = (name: string) => String(form.get(name) ?? "").trim();
    const name = text("name");
    if (text("kind") === "page") return { name, kind: "page", path: text("path") };
    if (text("kind") === "screen") return { name, kind: "screen", screen: text("screen") };
    const key = text("propertyKey");
    const value = String(form.get("propertyValue") ?? "");
    const revenueKey = text("revenueKey");
    const revenueCurrency = chosenKey(form.get("revenueCurrency"));
    return {
        name,
        kind: "event",
        eventName: text("eventName"),
        ...(key || value ? { propertyKey: key, propertyValue: value } : {}),
        ...(revenueKey || revenueCurrency ? { revenueKey, revenueCurrency } : {}),
    };
}

/** The goal a report is asked for, from its address. "none", which a goal dropdown sends for no goal, is none. */
export function readGoal(url: URL): string | null {
    return chosenKey(url.searchParams.get("goal")) || null;
}

/**
 * The goal a report is asked for, if it is still one of the project's: a goal
 * deleted since, kept in a bookmark, is dropped rather than failing the page.
 */
export function chosenGoal(url: URL, goals: Goal[]): string | null {
    const id = readGoal(url);
    return id !== null && goals.some((goal) => goal.id === id) ? id : null;
}

/** What a report's chart draws with a goal chosen: its conversion rate, or its conversions. */
export type GoalChart = "rate" | "conversions";

/** The chart's choice from the address: conversions when it says so, the rate otherwise. */
export function readGoalChart(url: URL): GoalChart {
    return url.searchParams.get("chart") === "conversions" ? "conversions" : "rate";
}

/**
 * The goal as the page's own choice, for its links and its API call, and the
 * chart's choice beside it: the rate, the default, is left out.
 */
export function goalParams(goal: string | null, chart: GoalChart = "rate"): Record<string, string> {
    return goal ? { goal, ...(chart === "conversions" ? { chart } : {}) } : {};
}

/** The goal as a query parameter after a report's own, or nothing. */
export function goalQuery(goal: string | null): string {
    return goal ? `&goal=${encodeURIComponent(goal)}` : "";
}
