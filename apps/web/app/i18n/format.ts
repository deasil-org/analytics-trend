import { createElement, Fragment, type ReactNode } from "react";
import type { Message } from "./catalog.ts";
import type { Locale } from "./locales.ts";

export type Params = Record<string, string | number>;
export type Tags = Record<string, (chunks: ReactNode) => ReactNode>;

// One of each per language for the life of the process: both are costly to
// build and a page formats hundreds of numbers.
const plurals = new Map<Locale, Intl.PluralRules>();
const numbers = new Map<Locale, Intl.NumberFormat>();

function pluralRules(locale: Locale): Intl.PluralRules {
    let rules = plurals.get(locale);
    if (!rules) plurals.set(locale, (rules = new Intl.PluralRules(locale)));
    return rules;
}

function numberFormat(locale: Locale): Intl.NumberFormat {
    let format = numbers.get(locale);
    if (!format) numbers.set(locale, (format = new Intl.NumberFormat(locale)));
    return format;
}

const percents = new Map<string, Intl.NumberFormat>();

/**
 * A share (0.42) as the language writes a percentage: 42% in English, 42 % in
 * French and German, where the sign and its space are the language's to place.
 */
export function formatPercent(locale: Locale, share: number, maximumFractionDigits = 0): string {
    const key = `${locale}:${maximumFractionDigits}`;
    let format = percents.get(key);
    if (!format)
        percents.set(
            key,
            (format = new Intl.NumberFormat(locale, { style: "percent", maximumFractionDigits })),
        );
    return format.format(share);
}

// The form the language uses for this count. Chosen by Intl.PluralRules, never
// by count === 1, because French counts zero as singular and English does not.
function pick(locale: Locale, message: Message, params: Params): string {
    if (typeof message === "string") return message;
    const count = params.count;
    if (typeof count !== "number") throw new Error("A plural message needs a numeric {count}.");
    return message[pluralRules(locale).select(count)] ?? message.other;
}

function fill(locale: Locale, text: string, params: Params): string {
    return text.replace(/\{(\w+)\}/g, (_, name: string) => {
        const value = params[name];
        if (value === undefined) throw new Error(`No value was given for {${name}} in "${text}".`);
        return typeof value === "number" ? numberFormat(locale).format(value) : value;
    });
}

/** A message as plain text, its placeholders filled and its numbers written as the language writes them. */
export function format(locale: Locale, message: Message, params: Params = {}): string {
    return fill(locale, pick(locale, message, params), params);
}

/**
 * A message with tagged parts, `Open the <demo>live demo</demo>`, each built by
 * the tag's function. The sentence stays whole in the catalog, so a translator
 * can move the link to wherever the language puts it.
 */
export function formatRich(
    locale: Locale,
    message: Message,
    params: Params,
    tags: Tags,
): ReactNode[] {
    const text = pick(locale, message, params);
    const nodes: ReactNode[] = [];
    let last = 0;
    for (const match of text.matchAll(/<(\w+)>(.*?)<\/\1>/gs)) {
        const [whole, name, inner] = match as unknown as [string, string, string];
        const build = tags[name];
        if (!build) throw new Error(`No element was given for <${name}> in "${text}".`);
        if (match.index > last) nodes.push(fill(locale, text.slice(last, match.index), params));
        nodes.push(
            createElement(Fragment, { key: nodes.length }, build(fill(locale, inner, params))),
        );
        last = match.index + whole.length;
    }
    if (last < text.length) nodes.push(fill(locale, text.slice(last), params));
    return nodes;
}
