import type { IncomingEvent } from "@analyticstrend/event-schema";
import type { Device } from "../collect/device.ts";
import type { Location } from "../collect/geo.ts";
import { REGIONS } from "../collect/regions.ts";
import { ENGAGEMENT_EVENT } from "../visits/signal.ts";

// The demo projects' made-up traffic. Random, but from a
// generator seeded by the project and the hour, so an hour always produces
// the same visits and tests can pin them. Location and device arrive as the
// families the collector would have resolved: no IP address or User-Agent is
// ever read or invented.

export type DemoProject = { id: string; kind: "web" | "extension" | "app" };

export type Visit = {
    anonymousId: string;
    client: "web" | "extension" | "app";
    location: Location;
    device: Device;
    // A primary language, as the collector would read it from Accept-Language.
    language: string;
    events: IncomingEvent[];
    // An extension removed this hour, recorded as the uninstall link records it;
    // or an app's desktop uninstaller sending an uninstall event.
    uninstall?: boolean;
    // The app's version this hour: the app and the extension
    // send one, the website none.
    appVersion?: string;
};

const HOUR_MS = 3_600_000;
const WEEK_MS = 7 * 24 * HOUR_MS;
const DAILY = { web: 200, extension: 100, app: 120 } as const;
const POOL = 2_000;
const RETURNING = { web: 0.45, extension: 0.85, app: 0.75 } as const;
// Growth of about 1% a week, from a fixed start so the curve is stable.
const GROWTH_EPOCH = Date.UTC(2026, 0, 5);

/** mulberry32: small, fast and good enough for made-up traffic. */
export function rng(seed: number): () => number {
    let state = seed >>> 0;
    return () => {
        state = (state + 0x6d2b79f5) >>> 0;
        let t = state;
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4_294_967_296;
    };
}

/** FNV-1a over the project and the hour. */
export function seedFor(projectId: string, hour: Date, salt = ""): number {
    let hash = 0x811c9dc5;
    for (const char of `${projectId}:${hour.toISOString()}:${salt}`) {
        hash ^= char.charCodeAt(0);
        hash = Math.imul(hash, 0x01000193) >>> 0;
    }
    return hash;
}

function uuid(random: () => number): string {
    const hex = Array.from({ length: 32 }, () => Math.floor(random() * 16).toString(16)).join("");
    return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-4${hex.slice(13, 16)}-a${hex.slice(17, 20)}-${hex.slice(20, 32)}`;
}

function poolId(projectId: string, index: number): string {
    return uuid(rng(seedFor(projectId, new Date(0), `pool-${index}`)));
}

function pick<T>(random: () => number, items: readonly (readonly [T, number])[]): T {
    const total = items.reduce((sum, [, weight]) => sum + weight, 0);
    let roll = random() * total;
    for (const [item, weight] of items) {
        roll -= weight;
        if (roll < 0) return item;
    }
    return items[items.length - 1]![0];
}

// Knuth's method: fine for the small means an hour has.
function poisson(random: () => number, mean: number): number {
    const limit = Math.exp(-mean);
    let count = 0;
    let product = random();
    while (product > limit) {
        count += 1;
        product *= random();
    }
    return count;
}

// A day's share per UTC hour: quiet overnight, peaking mid-afternoon.
const CURVE = (() => {
    const raw = Array.from(
        { length: 24 },
        (_, hour) => 0.35 + Math.max(0, Math.sin(((hour - 6) / 24) * 2 * Math.PI)),
    );
    const total = raw.reduce((sum, value) => sum + value, 0);
    return raw.map((value) => value / total);
})();

const COUNTRIES = [
    ["US", 30, ["California", "New York", "Texas", "Washington", "Illinois"]],
    ["CA", 14, ["Ontario", "Quebec", "British Columbia", "Alberta"]],
    ["GB", 11, ["England", "Scotland", "Wales"]],
    ["DE", 9, ["Bavaria", "Berlin", "Hesse"]],
    ["FR", 7, []],
    ["IN", 8, ["Maharashtra", "Karnataka", "Delhi"]],
    ["BR", 6, ["Sao Paulo", "Rio de Janeiro"]],
    ["JP", 5, ["Tokyo", "Osaka"]],
    ["NL", 4, []],
    ["AU", 4, ["New South Wales", "Victoria"]],
] as const;

// The languages each demo country's visitors read, weighted: enough that a
// country filter on the Languages tab shows more than one.
const LANGUAGES_BY_COUNTRY: Record<string, readonly (readonly [string, number])[]> = {
    US: [
        ["en", 88],
        ["es", 12],
    ],
    CA: [
        ["en", 74],
        ["fr", 26],
    ],
    GB: [["en", 100]],
    DE: [
        ["de", 92],
        ["en", 8],
    ],
    FR: [["fr", 100]],
    IN: [
        ["en", 70],
        ["hi", 30],
    ],
    BR: [
        ["pt", 94],
        ["en", 6],
    ],
    JP: [["ja", 100]],
    NL: [
        ["nl", 85],
        ["en", 15],
    ],
    AU: [["en", 100]],
};

function location(random: () => number): Location {
    const [country, , regions] = pick(
        random,
        COUNTRIES.map((entry) => [entry, entry[1]] as const),
    );
    const known = (REGIONS[country]?.regions ?? []) as readonly string[];
    const choices = regions.filter((name) => known.includes(name));
    return choices.length > 0
        ? { country, region: choices[Math.floor(random() * choices.length)]! }
        : { country };
}

const DEVICES: readonly (readonly [Device, number])[] = [
    [{ browser: "Chrome", os: "Windows", device: "desktop" }, 30],
    [{ browser: "Chrome", os: "macOS", device: "desktop" }, 14],
    [{ browser: "Safari", os: "macOS", device: "desktop" }, 8],
    [{ browser: "Edge", os: "Windows", device: "desktop" }, 10],
    [{ browser: "Firefox", os: "Windows", device: "desktop" }, 8],
    [{ browser: "Firefox", os: "Linux", device: "desktop" }, 3],
    [{ browser: "Safari", os: "iOS", device: "mobile" }, 14],
    [{ browser: "Chrome", os: "Android", device: "mobile" }, 11],
    [{ browser: "Safari", os: "iOS", device: "tablet" }, 2],
];
// Extensions run in desktop browsers.
const EXTENSION_DEVICES = DEVICES.filter(
    ([device]) => device.device === "desktop" && device.browser !== "Safari",
);

// A native app's User-Agent names no browser: the app declares its system and
// device type, and no browser is recorded.
const APP_DEVICES: readonly (readonly [Device, number])[] = [
    [{ browser: null, os: "iOS", device: "mobile" }, 30],
    [{ browser: null, os: "Android", device: "mobile" }, 24],
    [{ browser: null, os: "iOS", device: "tablet" }, 4],
    [{ browser: null, os: "macOS", device: "desktop" }, 18],
    [{ browser: null, os: "Windows", device: "desktop" }, 20],
    [{ browser: null, os: "Linux", device: "desktop" }, 4],
];
const DEVICES_BY_KIND = { web: DEVICES, extension: EXTENSION_DEVICES, app: APP_DEVICES } as const;

// A visitor's device and location, from the visitor's own id. An anonymous id
// lives in one browser's storage, so it never changes browser, system or
// device; a visitor drawn afresh on every visit would be counted once under
// each, and the Devices and Locations shares would add up to more than 100%.
// Releases on a fixed cadence from a fixed date, so the demo keeps moving
// for as long as it runs: a minor every `every`, a patch `patchAfter` later,
// and for the app a beta `betaBefore` the next minor. The
// version numbers count releases since the epoch.
type Releases = {
    major: number;
    epoch: number;
    every: number;
    patchAfter: number;
    betaBefore: number | null;
    maxLag: number;
};
const DAY = 24 * HOUR_MS;
const RELEASES: Partial<Record<DemoProject["kind"], Releases>> = {
    app: {
        major: 2,
        epoch: Date.UTC(2026, 0, 5),
        every: 28 * DAY,
        patchAfter: 9 * DAY,
        betaBefore: 10 * DAY,
        maxLag: 20 * DAY,
    },
    // Browsers update extensions by themselves, within a few days.
    extension: {
        major: 1,
        epoch: Date.UTC(2026, 0, 19),
        every: 42 * DAY,
        patchAfter: 12 * DAY,
        betaBefore: null,
        maxLag: 4 * DAY,
    },
};

/**
 * The version a user runs at a moment: the latest release that came out at
 * least their own update lag before it. Most update within days and a few take
 * weeks; one in fifty runs the beta as soon as it is out. Drawn from the user's
 * own id, so a user only ever moves forward.
 */
export function versionOf(
    project: DemoProject,
    anonymousId: string,
    at: number,
): string | undefined {
    const plan = RELEASES[project.kind];
    if (!plan) return undefined;
    const random = rng(seedFor(project.id, new Date(0), `version-${anonymousId}`));
    const tester = plan.betaBefore !== null && random() < 0.02;
    // Testers update at once, so leaving the beta for its release never goes back.
    const lag = tester ? 0 : Math.floor(random() ** 2 * plan.maxLag);
    const release = (index: number) => plan.epoch + index * plan.every;
    const next = Math.max(0, Math.floor((at - plan.epoch) / plan.every) + 1);
    if (tester && at >= release(next) - plan.betaBefore!) return `${plan.major}.${next}.0-beta.1`;
    const seen = at - lag;
    const minor = Math.max(0, Math.floor((seen - plan.epoch) / plan.every));
    return `${plan.major}.${minor}.${seen - release(minor) >= plan.patchAfter ? 1 : 0}`;
}

function traitsOf(
    project: DemoProject,
    anonymousId: string,
): { device: Device; location: Location; language: string } {
    const random = rng(seedFor(project.id, new Date(0), `traits-${anonymousId}`));
    const device = pick(random, DEVICES_BY_KIND[project.kind]);
    const where = location(random);
    // Drawn after the others, so adding it changed no visitor's device or place.
    return {
        device,
        location: where,
        language: pick(
            random,
            (where.country && LANGUAGES_BY_COUNTRY[where.country]) || [["en", 1]],
        ),
    };
}

const PATHS = [
    ["/", 20],
    ["/recipes/lemon-pasta", 9],
    ["/recipes/miso-soup", 7],
    ["/recipes/banana-bread", 8],
    ["/recipes/chickpea-curry", 6],
    ["/search", 10],
    ["/saved", 5],
    ["/about", 2],
    ["/recipes/shakshuka", 5],
    ["/collections/weeknight", 6],
    ["/blog/knife-skills", 3],
] as const;

type Arrival = Record<string, string>;
const ARRIVALS: readonly (readonly [Arrival, number])[] = [
    [{}, 30],
    [{ $referrer: "www.google.com" }, 32],
    [{ $referrer: "duckduckgo.com" }, 5],
    [{ $referrer: "www.bing.com" }, 4],
    [{ $referrer: "www.reddit.com" }, 6],
    [{ $referrer: "news.ycombinator.com" }, 3],
    [{ $referrer: "www.pinterest.com" }, 6],
    [
        {
            $utm_source: "newsletter",
            $utm_medium: "email",
            $utm_campaign: "autumn-recipes",
            $utm_content: "header",
        },
        8,
    ],
    [
        {
            $utm_source: "instagram",
            $utm_medium: "social",
            $utm_campaign: "autumn-recipes",
            $utm_content: "story",
        },
        4,
    ],
    [{ $ref: "producthunt" }, 2],
    [{ $referrer: "chatgpt.com" }, 3],
    // ChatGPT tags the links it shows.
    [{ $utm_source: "chatgpt.com" }, 2],
    [{ $referrer: "claude.ai" }, 1],
    // Sites the hostname list does not know, as most blogs and forums are.
    [{ $referrer: "www.seriouseats-forum.example" }, 2],
    [{ $referrer: "weeknightcooks.example" }, 2],
];

function webEvents(random: () => number, hourStart: number): IncomingEvent[] {
    const arrival = pick(random, ARRIVALS);
    let ts = hourStart + Math.floor(random() * (HOUR_MS - 15 * 60_000));
    const events: IncomingEvent[] = [];
    const pages = 1 + Math.floor(random() * 6);
    let previous: string | undefined;
    for (let index = 0; index < pages; index += 1) {
        const path = pick(random, PATHS);
        const props = {
            $path: path,
            ...(previous === undefined ? arrival : { $from_path: previous }),
        };
        events.push({ name: "page_view", ts: new Date(ts).toISOString(), props });
        previous = path;
        if (path.startsWith("/recipes/") && random() < 0.18) {
            events.push({
                name: "recipe_saved",
                ts: new Date(ts + 20_000).toISOString(),
                props: { recipe: path.slice(9) },
            });
        }
        if (path === "/search")
            events.push({ name: "search", ts: new Date(ts + 5_000).toISOString() });
        // How long the page was visible, as the web SDK reports it on leaving.
        // One single-page visit in four is a glance, which
        // makes it a bounce.
        const read = 30_000 + Math.floor(random() * 90_000);
        const visible =
            pages === 1 && random() < 0.25
                ? 2_000 + Math.floor(random() * 7_000)
                : Math.min(read - 1_000, 1_800_000);
        events.push({
            name: ENGAGEMENT_EVENT,
            ts: new Date(ts + visible).toISOString(),
            props: { $engaged_ms: visible, $path: path },
        });
        ts += read;
    }
    if (random() < 0.03) events.push({ name: "newsletter_signup", ts: new Date(ts).toISOString() });
    return events;
}

const FEATURES = [
    ["tabs_grouped", 10],
    ["tabs_closed", 8],
    ["session_saved", 4],
    ["settings_opened", 1],
] as const;

function extensionEvents(random: () => number, hourStart: number): IncomingEvent[] {
    let ts = hourStart + Math.floor(random() * (HOUR_MS - 10 * 60_000));
    const events: IncomingEvent[] = [{ name: "popup_opened", ts: new Date(ts).toISOString() }];
    const uses = 1 + Math.floor(random() * 3);
    for (let index = 0; index < uses; index += 1) {
        ts += 10_000 + Math.floor(random() * 60_000);
        events.push({ name: pick(random, FEATURES), ts: new Date(ts).toISOString() });
    }
    return events;
}

const APP_ACTIONS = [
    ["note_created", 10],
    ["sync_finished", 8],
    ["note_shared", 3],
    ["sync_failed", 1],
] as const;

// A session of the app, with the screens it shows: opened
// on Notes, or on Onboarding for a newcomer; the editor before a note is
// made, Share before one is shared, Sync status now and then around a sync,
// and Settings once in a while.
function appEvents(random: () => number, hourStart: number, newcomer = false): IncomingEvent[] {
    let ts = hourStart + Math.floor(random() * (HOUR_MS - 15 * 60_000));
    const at = () => new Date(ts).toISOString();
    const wait = (least: number, spread: number) => {
        ts += least + Math.floor(random() * spread);
    };
    const events: IncomingEvent[] = [{ name: "app_opened", ts: at() }];
    const screen = (name: string) =>
        events.push({ name: "screen_view", ts: at(), props: { $screen: name } });
    wait(1_000, 3_000);
    if (newcomer) {
        screen("Onboarding");
        wait(20_000, 60_000);
    }
    screen("Notes");
    const uses = 1 + Math.floor(random() * 4);
    for (let index = 0; index < uses; index += 1) {
        wait(15_000, 120_000);
        const action = pick(random, APP_ACTIONS);
        if (action === "note_created") {
            screen("Note editor");
            wait(10_000, 60_000);
        } else if (action === "note_shared") {
            screen("Share");
            wait(3_000, 10_000);
        } else if (random() < 0.3) {
            screen("Sync status");
            wait(2_000, 8_000);
        }
        events.push({ name: action, ts: at() });
    }
    if (random() < 0.1) {
        wait(5_000, 30_000);
        screen("Settings");
    }
    return events;
}

const EVENTS_BY_KIND = { web: webEvents, extension: extensionEvents, app: appEvents } as const;

/** The made-up visits for one project and one UTC hour. */
export function hourOfTraffic(project: DemoProject, hourStart: Date): Visit[] {
    const random = rng(seedFor(project.id, hourStart));
    const start = hourStart.getTime();
    const weekday = hourStart.getUTCDay();
    const dayFactor = weekday === 0 || weekday === 6 ? 0.7 : 1.12;
    const growth = 1.01 ** Math.max(0, (start - GROWTH_EPOCH) / WEEK_MS);
    // Growth is measured against the start of the year, then scaled so today's
    // volume is near the target rather than far above it.
    const mean =
        DAILY[project.kind] * dayFactor * CURVE[hourStart.getUTCHours()]! * (growth / 1.01 ** 40);

    const visits: Visit[] = [];
    const count = poisson(random, mean);
    for (let index = 0; index < count; index += 1) {
        // The same draws in the same order as before, so no website or extension
        // visit changed; a newcomer is a user drawn afresh.
        const returning = random() < RETURNING[project.kind];
        const anonymousId = returning
            ? poolId(project.id, Math.floor(random() * POOL))
            : uuid(random);
        visits.push({
            anonymousId,
            client: project.kind,
            ...traitsOf(project, anonymousId),
            events: EVENTS_BY_KIND[project.kind](random, start, !returning),
        });
    }

    // About one uninstall a day for the extension, from its returning users.
    if (project.kind === "extension" && random() < 1 / 24) {
        const anonymousId = poolId(project.id, Math.floor(random() * POOL));
        visits.push({
            anonymousId,
            client: "extension",
            ...traitsOf(project, anonymousId),
            events: [
                {
                    name: "uninstall",
                    ts: new Date(start + Math.floor(random() * HOUR_MS)).toISOString(),
                },
            ],
            uninstall: true,
        });
    }
    // About one uninstall a day for the app, from returning desktop users: a
    // desktop uninstaller can send one, and a mobile app is removed without
    // running anything. Pool ids are tried in turn until one is on a desktop.
    if (project.kind === "app" && random() < 1 / 24) {
        let index = Math.floor(random() * POOL);
        while (traitsOf(project, poolId(project.id, index)).device.device !== "desktop")
            index = (index + 1) % POOL;
        const anonymousId = poolId(project.id, index);
        visits.push({
            anonymousId,
            client: "app",
            ...traitsOf(project, anonymousId),
            events: [
                {
                    name: "uninstall",
                    ts: new Date(start + Math.floor(random() * HOUR_MS)).toISOString(),
                },
            ],
            uninstall: true,
        });
    }
    // Every visit of the app sends its version, its uninstaller included; an
    // extension's uninstall comes from the uninstall link, which sends none.
    return visits.map((visit) => {
        if (visit.uninstall && visit.client === "extension") return visit;
        const appVersion = versionOf(project, visit.anonymousId, start);
        return appVersion ? { ...visit, appVersion } : visit;
    });
}
