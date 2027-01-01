// This site's own analytics, through its own SDK: page views, no cookies and
// nothing that identifies anyone. Free of React on purpose: the docs, a
// separate VitePress build on the same origin, count their pages through this
// same module, so there is one key and one set of rules for the whole site. The write key is public by design. It only
// lets a browser send events to this one project, never read them back.
import { init } from "@analyticstrend/web";
import { OUTBOUND_HOSTS } from "./outbound.ts";

const WRITE_KEY = "wk_60358cb9553624877aa8e32a1d40891c";

// Only the hosted site counts. Development and every self-hosted copy of this
// dashboard would otherwise report their visitors to us, which nobody running
// their own copy signed up for.
const SITE_HOSTNAME = "analyticstrend.com";

// Shared with the docs site, which is another build on the same origin, so a
// visit that moves between the two still reads as one path.
const LAST_PATH_KEY = "analyticstrend:last-path";

export function isTrackedHost(hostname: string): boolean {
    return hostname === SITE_HOSTNAME;
}

const KINDS = ["web", "extension", "app"] as const;

// Every event this site sends, and the only values each property may take.
// Nothing typed by a person is ever a value, and no
// event names an account, a project or a person. The docs' disclosure test
// reads this list, so an event added here must be disclosed too.
export const SITE_EVENTS = {
    signed_up: {},
    // Why, from the API's status alone: never its message, and never which
    // field was wrong in a way that echoes what was typed.
    // A form a script filled in sends nothing: nobody failed to sign up.
    signup_failed: { reason: ["invalid", "email_taken", "limit", "error"] },
    signed_in: {},
    // "rejected" covers an unknown address and a wrong password alike: the API
    // answers them the same, and the event must not tell them apart either.
    // "limit" is the API's cap on failed attempts, and "honeypot" a form a
    // script filled in, kept apart so bots do not read as people locked out.
    sign_in_failed: { reason: ["rejected", "limit", "honeypot"] },
    password_reset_requested: {},
    password_reset_completed: {},
    email_confirmed: {},
    project_created: { kind: KINDS },
    install_code_copied: { kind: KINDS, what: ["command", "code", "key"] },
    first_event_received: { kind: KINDS },
    cta_clicked: { place: ["home_hero", "home_trial", "pricing"], target: ["signup", "demo"] },
    disclosure_copied: { what: ["manifest", "policy", "link"] },
    outbound_link_clicked: { host: [...OUTBOUND_HOSTS, "other"] },
    docs_code_copied: {},
    article_finished: {},
} as const satisfies Record<string, Record<string, readonly string[]>>;

type Registry = typeof SITE_EVENTS;
export type SiteEvent = keyof Registry;
export type SiteProps<N extends SiteEvent> = {
    [K in keyof Registry[N]]: Registry[N][K] extends readonly (infer V)[] ? V : never;
};
export type PropsArg<N extends SiteEvent> = keyof Registry[N] extends never ? [] : [SiteProps<N>];
export type SiteTracker = <N extends SiteEvent>(name: N, ...props: PropsArg<N>) => void;

export function isSiteEvent(name: string, props: Record<string, unknown>): boolean {
    if (!Object.hasOwn(SITE_EVENTS, name)) return false;
    const allowed = SITE_EVENTS[name as SiteEvent] as Record<string, readonly string[]>;
    const keys = Object.keys(props);
    return (
        keys.length === Object.keys(allowed).length &&
        keys.every(
            (key) => Object.hasOwn(allowed, key) && allowed[key].includes(props[key] as string),
        )
    );
}

// The path is passed in, already masked, and always sent: the SDK would
// otherwise fill $path in from the raw URL, project id, token and all.
export function sendSiteEvent(
    target: { track(name: string, props: Record<string, unknown>): unknown },
    hostname: string,
    path: string,
    name: string,
    props: Record<string, unknown>,
): boolean {
    if (!isTrackedHost(hostname) || !isSiteEvent(name, props)) return false;
    void target.track(name, { ...props, $path: path });
    return true;
}

function decode(segment: string): string {
    try {
        return decodeURIComponent(segment);
    } catch {
        return segment;
    }
}

// The path as a route rather than as a URL: every segment a route parameter
// matched becomes the parameter's name. An invitation link's token is a
// credential and a project's id would tie a visitor to one customer, and
// matching on the router's own parameters means a route added later is
// covered without anyone remembering to list it here. Null for the operator
// screen, whose traffic is ours and would skew every number.
export function maskPath(
    pathname: string,
    params: Record<string, string | undefined>,
): string | null {
    if (pathname === "/admin" || pathname.startsWith("/admin/")) return null;
    const names = new Map(
        Object.entries(params).flatMap(([name, value]) => (value ? [[value, name] as const] : [])),
    );
    return pathname
        .split("/")
        .map((segment) => {
            const name = names.get(decode(segment));
            return name ? `:${name}` : segment;
        })
        .join("/");
}

// Where a page view came from. The SDK would otherwise take a new document's
// first one from document.referrer, which holds the raw path of the page
// before, token and all. This one only ever hands back a path that was
// already masked: this document's last, or, when the visit came from this
// site, the tab's.
export function previousPath(input: {
    last?: string;
    stored: string | null | undefined;
    referrer: string;
    origin: string;
}): string | undefined {
    if (input.last) return input.last;
    let referrerOrigin: string | undefined;
    try {
        referrerOrigin = new URL(input.referrer).origin;
    } catch {
        return undefined;
    }
    return referrerOrigin === input.origin ? (input.stored ?? undefined) : undefined;
}

type Client = ReturnType<typeof init>;
let client: Client | undefined;
let last: string | undefined;

function readStored(): string | null {
    try {
        return sessionStorage.getItem(LAST_PATH_KEY);
    } catch {
        return null;
    }
}

function store(path: string): void {
    try {
        sessionStorage.setItem(LAST_PATH_KEY, path);
    } catch {
        // Private modes that refuse storage lose only the link between documents.
    }
}

function siteClient(): Client {
    client ??= init({ writeKey: WRITE_KEY });
    return client;
}

// Browser-only and built on first use: the SDK reaches for localStorage and
// window listeners, and neither exists while the server renders.
export function trackPageView(path: string): void {
    if (typeof window === "undefined" || !isTrackedHost(location.hostname)) return;
    const from = previousPath({
        last,
        stored: readStored(),
        referrer: document.referrer,
        origin: location.origin,
    });
    // Both paths passed explicitly: the SDK's own are the raw URL's, and props
    // given here take their place. An undefined from-path is left out of the
    // event rather than filled in from the referrer.
    void siteClient().track("page_view", { $path: path, $from_path: from });
    last = path;
    store(path);
}

// A site event, from the dashboard or the docs, with the masked path of the
// page it happened on.
export function trackEvent<N extends SiteEvent>(
    path: string,
    name: N,
    ...props: PropsArg<N>
): void {
    if (typeof window === "undefined" || !isTrackedHost(location.hostname)) return;
    sendSiteEvent(siteClient(), location.hostname, path, name, props[0] ?? {});
}
