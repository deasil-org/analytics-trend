import { isbot } from "isbot";

// Families only, never versions: every extra detail makes one browser easier
// to pick out of a crowd, and families answer what customers ask, which
// browsers to test on and how much traffic is mobile.
// The browser is null for a native app, which declares its system and device
// type but runs in no browser; the device type is null when it declared only
// a system.
export type Device = {
    browser: string | null;
    os: string;
    device: "desktop" | "mobile" | "tablet" | null;
};

// Brands a Chromium browser lists in Sec-CH-UA, and the name each is shown
// as. A fixed list on purpose: the header is whatever the client sends, and an
// open one would let anyone write a "browser" into a customer's report. Adding
// a browser is one line here.
const BRANDS = new Map<string, string>([
    ["microsoft edge", "Edge"],
    ["opera", "Opera"],
    ["opera gx", "Opera"],
    ["brave", "Brave"],
    ["vivaldi", "Vivaldi"],
    ["yandex", "Yandex"],
    ["samsung internet", "Samsung Internet"],
    ["duckduckgo", "DuckDuckGo"],
    ["whale", "Whale"],
    ["google chrome", "Chrome"],
]);

type Rule = [test: (ua: string) => boolean, name: string];
const has =
    (...tokens: string[]) =>
    (ua: string) =>
        tokens.some((token) => ua.includes(token));

// First match wins, and the order matters: Edge's User-Agent also says Chrome
// and Safari, and nearly everything says Safari.
const BROWSERS: Rule[] = [
    [has("Edg/", "EdgA/", "EdgiOS/"), "Edge"],
    [has("OPR/", "Opera"), "Opera"],
    [has("SamsungBrowser/"), "Samsung Internet"],
    [has("YaBrowser/"), "Yandex"],
    [has("Vivaldi/"), "Vivaldi"],
    [has("Whale/"), "Whale"],
    [has("UCBrowser/"), "UC Browser"],
    [has("DuckDuckGo/", "Ddg/"), "DuckDuckGo"],
    [has("Brave/"), "Brave"],
    [has("Firefox/", "FxiOS/"), "Firefox"],
    [has("CriOS/", "Chrome/"), "Chrome"],
    [(ua) => ua.includes("Safari/") && ua.includes("Version/"), "Safari"],
];

const SYSTEMS: Rule[] = [
    [has("iPad"), "iPadOS"],
    [has("iPhone", "iPod"), "iOS"],
    [has("Android"), "Android"],
    [has("CrOS"), "ChromeOS"],
    [has("Windows"), "Windows"],
    [has("Macintosh", "Mac OS X"), "macOS"],
    [has("Linux"), "Linux"],
];

function first(rules: Rule[], ua: string): string | undefined {
    return rules.find(([test]) => test(ua))?.[1];
}

// Sec-CH-UA reads like `"Brave";v="129", "Chromium";v="129", "Not_A Brand";v="24"`.
// Only names followed by ;v= are brands; the other quoted values are versions.
function browserFromBrands(header: string | undefined): string | undefined {
    if (!header) return undefined;
    for (const [, brand] of header.matchAll(/"([^"]*)"\s*;\s*v=/g)) {
        const name = BRANDS.get(brand!.trim().toLowerCase());
        if (name) return name;
    }
    return undefined;
}

function deviceType(ua: string): Device["device"] {
    if (ua.includes("iPad") || (ua.includes("Android") && !ua.includes("Mobile"))) return "tablet";
    if (/Mobi|iPhone|iPod/.test(ua)) return "mobile";
    return "desktop";
}

// Null when there is nothing to classify: no User-Agent, or one that does not
// claim to be a browser. Every browser's starts with Mozilla/; curl's, Node's
// and a server's do not, and recording them as "Other on desktop" would
// quietly inflate the desktop share with traffic no person made.
export function classifyUserAgent(userAgent?: string, brands?: string): Device | null {
    const ua = userAgent?.trim();
    if (!ua || !ua.startsWith("Mozilla/")) return null;
    return {
        browser: browserFromBrands(brands) ?? first(BROWSERS, ua) ?? "Other",
        os: first(SYSTEMS, ua) ?? "Other",
        device: deviceType(ua),
    };
}

// What a native app says it runs on, for when its User-Agent names nothing:
// event-schema has already dropped any value off its lists, so these are the
// collector's own families. A device type alone is not used, since a user is
// recorded by their system (analytics/live.ts).
export function declaredDevice(declared: {
    os?: string;
    deviceType?: Device["device"];
}): Device | null {
    if (!declared.os) return null;
    return { browser: null, os: declared.os, device: declared.deviceType ?? null };
}

// A bot is a browser that admits it: a Mozilla/ User-Agent that isbot knows.
// HTTP libraries are left alone although isbot flags them, because sending
// events from a server with curl or Node is documented and supported.
export function isBotUserAgent(userAgent?: string): boolean {
    return userAgent !== undefined && userAgent.startsWith("Mozilla/") && isbot(userAgent);
}
