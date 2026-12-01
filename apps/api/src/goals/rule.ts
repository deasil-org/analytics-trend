import { ENGAGEMENT_EVENT, EVENT_NAME_PATTERN, LIMITS } from "@analyticstrend/event-schema";
import { Prisma } from "@prisma/client";
import { escapeLike } from "../admin/logins.ts";
import type { Refused } from "../i18n/locale.ts";
import { REVENUE_CURRENCIES, type RevenueCurrency } from "../product-limits.ts";

// What a goal is: an event, optionally with one
// property equal to a value, a page, exactly or by a prefix ending in *, or an
// app's screen, the same way.
// And how one becomes a condition on raw events (§2.4), with every value a
// parameter: a goal is typed by a customer, so nothing of it is interpolated.

export { REVENUE_CURRENCIES, type RevenueCurrency };
export type Revenue = { key: string; currency: RevenueCurrency };

export type GoalRule =
    | {
          kind: "event";
          eventName: string;
          propertyKey?: string;
          propertyValue?: string;
          revenue?: Revenue;
      }
    | { kind: "page"; path: string }
    | { kind: "screen"; screen: string };

export type GoalRow = {
    kind: string;
    eventName: string | null;
    propertyKey: string | null;
    propertyValue: string | null;
    path: string | null;
    revenueKey?: string | null;
    revenueCurrency?: string | null;
};

const MAX_NAME = 60;
const MAX_KEY = 64;
const MAX_VALUE = 200;
// The link events' properties and a form submission's:
// the only reserved keys a goal may match, since the
// rest describe the visit rather than the action.
const RESERVED_KEYS = new Set(["$host", "$file", "$form"]);

type Parsed = { ok: true; name: string; rule: GoalRule } | ({ ok: false } & Refused);

const text = (value: unknown) => (typeof value === "string" ? value : undefined);

const isCurrency = (value: unknown): value is RevenueCurrency =>
    typeof value === "string" && (REVENUE_CURRENCIES as readonly string[]).includes(value);

// The revenue an event goal names, if any. A page or screen goal has none.
function parseRevenue(
    body: Record<string, unknown>,
): { ok: true; revenue?: Revenue } | ({ ok: false } & Refused) {
    const key = text(body.revenueKey)?.trim() || undefined;
    const currency = text(body.revenueCurrency) || undefined;
    if (key === undefined && currency === undefined) return { ok: true };
    if (key === undefined || currency === undefined) return { ok: false, error: "revenueBoth" };
    if (key.startsWith("$")) return { ok: false, error: "revenueOwnProperty" };
    if (key.length > MAX_KEY)
        return { ok: false, error: "propertyNameLength", params: { max: MAX_KEY } };
    if (!isCurrency(currency)) return { ok: false, error: "chooseCurrency" };
    return { ok: true, revenue: { key, currency } };
}

export function parseGoal(input: unknown, projectKind: string): Parsed {
    if (typeof input !== "object" || input === null)
        return { ok: false, error: "goalNeedsNameRule" };
    const body = input as Record<string, unknown>;

    const name = text(body.name)?.trim() ?? "";
    if (name.length === 0 || name.length > MAX_NAME)
        return { ok: false, error: "nameLength", params: { max: MAX_NAME } };

    const revenue = parseRevenue(body);
    if (!revenue.ok) return revenue;
    if (revenue.revenue && body.kind !== "event") return { ok: false, error: "revenueEventOnly" };
    const withRevenue = revenue.revenue ? { revenue: revenue.revenue } : {};

    if (body.kind === "page") {
        if (projectKind !== "web") return { ok: false, error: "pagesWebsiteOnly" };
        const path = text(body.path) ?? "";
        if (!path.startsWith("/")) return { ok: false, error: "pageStartsSlash" };
        if (path.length > LIMITS.MAX_CAPTURED_PATH_LENGTH) {
            return {
                ok: false,
                error: "pageLength",
                params: { max: LIMITS.MAX_CAPTURED_PATH_LENGTH },
            };
        }
        if (path.slice(0, -1).includes("*")) return { ok: false, error: "pageStar" };
        return { ok: true, name, rule: { kind: "page", path } };
    }

    if (body.kind === "screen") {
        if (projectKind !== "app") return { ok: false, error: "screensAppOnly" };
        const screen = text(body.screen)?.trim() ?? "";
        if (screen.length === 0 || screen === "*") return { ok: false, error: "screenNeedsName" };
        if (screen.length > LIMITS.MAX_CAPTURED_PATH_LENGTH) {
            return {
                ok: false,
                error: "screenLength",
                params: { max: LIMITS.MAX_CAPTURED_PATH_LENGTH },
            };
        }
        if (screen.slice(0, -1).includes("*")) return { ok: false, error: "screenStar" };
        return { ok: true, name, rule: { kind: "screen", screen } };
    }

    if (body.kind !== "event") return { ok: false, error: "goalKinds" };
    const eventName = text(body.eventName) ?? "";
    if (!EVENT_NAME_PATTERN.test(eventName)) {
        return { ok: false, error: "eventNameRule" };
    }
    if (eventName === ENGAGEMENT_EVENT) {
        return { ok: false, error: "engagementNotGoal" };
    }

    const propertyKey = text(body.propertyKey)?.trim() || undefined;
    const propertyValue = text(body.propertyValue) || undefined;
    if (propertyKey === undefined && propertyValue === undefined)
        return { ok: true, name, rule: { kind: "event", eventName, ...withRevenue } };
    if (propertyKey === undefined || propertyValue === undefined) {
        return { ok: false, error: "propertyBoth" };
    }
    if (propertyKey.length > MAX_KEY)
        return { ok: false, error: "propertyNameLength", params: { max: MAX_KEY } };
    if (propertyKey.startsWith("$") && !RESERVED_KEYS.has(propertyKey)) {
        return { ok: false, error: "reservedProperties" };
    }
    if (propertyValue.length > MAX_VALUE)
        return { ok: false, error: "propertyValueLength", params: { max: MAX_VALUE } };
    return {
        ok: true,
        name,
        rule: { kind: "event", eventName, propertyKey, propertyValue, ...withRevenue },
    };
}

export function ruleOf(row: GoalRow): GoalRule {
    if (row.kind === "page") return { kind: "page", path: row.path ?? "/" };
    // A screen goal keeps its screen in the path column.
    if (row.kind === "screen") return { kind: "screen", screen: row.path ?? "" };
    const revenue =
        row.revenueKey && isCurrency(row.revenueCurrency)
            ? { revenue: { key: row.revenueKey, currency: row.revenueCurrency } }
            : {};
    return row.propertyKey !== null && row.propertyValue !== null
        ? {
              kind: "event",
              eventName: row.eventName ?? "",
              propertyKey: row.propertyKey,
              propertyValue: row.propertyValue,
              ...revenue,
          }
        : { kind: "event", eventName: row.eventName ?? "", ...revenue };
}

/**
 * The amount an event under `alias` adds to the goal's revenue: its revenue
 * property as a number, when it is a JSON number or a string that reads as
 * one, and nothing otherwise. NULL for a goal with no revenue.
 */
export function revenueAmount(rule: GoalRule, alias = "e"): Prisma.Sql {
    if (rule.kind !== "event" || !rule.revenue) return Prisma.sql`NULL::numeric`;
    const value = Prisma.sql`${Prisma.raw(`"${alias}"."props"`)}->${rule.revenue.key}`;
    return Prisma.sql`(CASE
    WHEN jsonb_typeof(${value}) = 'number' THEN (${value})::text::numeric
    WHEN jsonb_typeof(${value}) = 'string' AND (${value} #>> '{}') ~ '^-?[0-9]+([.][0-9]+)?$' THEN (${value} #>> '{}')::numeric
    END)`;
}

/** The rule as a condition on Event rows under `alias`. */
export function ruleCondition(rule: GoalRule, alias = "e"): Prisma.Sql {
    const name = Prisma.raw(`"${alias}"."name"`);
    const props = Prisma.raw(`"${alias}"."props"`);
    if (rule.kind === "event") {
        if (rule.propertyKey === undefined) return Prisma.sql`${name} = ${rule.eventName}`;
        // ->> reads a number or a boolean as text, so "7" matches 7.
        return Prisma.sql`(${name} = ${rule.eventName} AND ${props}->>${rule.propertyKey} = ${rule.propertyValue})`;
    }
    if (rule.kind === "screen") {
        if (rule.screen.endsWith("*")) {
            const prefix = `${escapeLike(rule.screen.slice(0, -1))}%`;
            return Prisma.sql`(${name} = 'screen_view' AND ${props}->>'$screen' LIKE ${prefix})`;
        }
        return Prisma.sql`(${name} = 'screen_view' AND ${props}->>'$screen' = ${rule.screen})`;
    }
    if (rule.path.endsWith("*")) {
        const prefix = `${escapeLike(rule.path.slice(0, -1))}%`;
        return Prisma.sql`(${name} = 'page_view' AND ${props}->>'$path' LIKE ${prefix})`;
    }
    return Prisma.sql`(${name} = 'page_view' AND ${props}->>'$path' = ${rule.path})`;
}
