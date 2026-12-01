import { createHash } from "node:crypto";
import { DEFAULT_LOCALE, LOCALES, type Locale } from "../i18n/locales.ts";
import { loadMessages } from "../i18n/messages.server.ts";
import { createTranslator, type Translator } from "../i18n/react.tsx";
import { apiFetch } from "./api.ts";
import { clientAddress } from "./client-address.server.ts";
import { createDemoPasses, type DemoPasses, demoPassKey } from "./demo-pass.server.ts";
import { SITE_NAME } from "./seo.ts";
import { createSignupLimit } from "./signup-limit.server.ts";

// The demo's door: what the web server asks before React Router sees a
// request (server.ts). Every filter, range and setting of the demo is in its
// addresses, so a crawler following its links never runs out of new ones, and
// each one costs a rendered screen and its queries.
//
// The limits used to be asked in the loaders. On 2026-11-13 a crawler sent 21
// requests a second for hours; the loaders turned 97% of them away and the
// site still stopped answering, because a refusal there came after three API
// calls and before a whole rendered error page. Here a refusal is a lookup
// and a string that was built once: no API call, nothing rendered.
//
// That kept the site up, but the limits count everyone together: for as long
// as a crawl lasted, a person opening the demo was told it was busy. So the
// door also asks for a pass (demo-pass.server.ts, demo pass spec). A person
// gets one by a press. A crawler follows links and presses nothing: it is
// answered with a small page that costs what a refusal costs, and it takes
// none of the screens people share.

// How many demo screens everyone together may load in a minute, and one
// address in five. A person exploring loads a handful a minute. 60 a minute
// is about what the server renders with a tenth of one core; the limit that
// took the site down let 200 through.
export const DEMO_SCREENS_PER_MINUTE = 60;
export const DEMO_SCREENS_PER_ADDRESS = 120;
// How many passes one address may ask for in five minutes. A browser asks
// once in an hour or two.
export const DEMO_PASSES_PER_ADDRESS = 20;
const MINUTE_SECONDS = 60;
const ADDRESS_WINDOW_SECONDS = 300;
const EVERYONE = "demo";
const SIGNED_IN = "signed-in";

// How a request carries its pass: a header where the browser's own code is
// asking (a screen's data), the address where the browser is loading a page.
// The browser's side of both is app/lib/demo-pass.ts.
export const DEMO_PASS_HEADER = "x-demo-pass";
export const DEMO_PASS_PARAM = "pass";

/** A request as the server has it before anything is parsed: its method, its path and query, and its raw headers. */
export type DoorRequest = {
    method?: string;
    url: string;
    headers: Record<string, string | string[] | undefined>;
};
/** What the door answers by itself: a refusal, the small page, or a pass. */
export type Answer = { status: number; headers: Record<string, string>; body: string };
/**
 * Let in, with something for the server to do first. The app is given `url`,
 * the address without the pass, so no loader reads the pass and no link is
 * drawn with it. `pass` is put back on a redirect from one demo address to
 * another (keepDemoPass); null when there is nothing to put back.
 */
export type Admission = { url: string; pass: string | null };
/** Null lets the request in as it is. An Answer has a status; an Admission has none. */
export type DemoDoor = (request: DoorRequest) => Answer | Admission | null;

type Target = { id: string | null; locale: Locale; kind: "page" | "data" | "csv" };

// /demo, or a project's screens, in any language the site is written in, with
// anything after: a screen, ".data" (how the dashboard asks for a screen's
// data when moving between them), ".csv", a query. Without regard to case,
// as React Router matches its routes.
const PREFIXES = LOCALES.filter((locale) => locale !== DEFAULT_LOCALE).join("|");
const DEMO_ADDRESS = new RegExp(`^/(?:(${PREFIXES})/)?(?:demo|projects/([^/.]+))(?=[/.]|$)`, "i");
// Where a browser asks for a pass, with a POST.
const PASS_ADDRESS = new RegExp(`^/(?:(?:${PREFIXES})/)?demo/pass/?$`, "i");

// The address without its pass, and the pass it carried.
function splitPass(url: string): { url: string; pass: string | null } {
    const at = url.indexOf("?");
    if (at < 0) return { url, pass: null };
    const query = new URLSearchParams(url.slice(at + 1));
    if (!query.has(DEMO_PASS_PARAM)) return { url, pass: null };
    const pass = query.get(DEMO_PASS_PARAM);
    query.delete(DEMO_PASS_PARAM);
    const rest = query.toString();
    return { url: rest ? `${url.slice(0, at)}?${rest}` : url.slice(0, at), pass };
}

function targetOf(url: string): Target | null {
    let path = url.split("?")[0] ?? "";
    // React Router matches the decoded path, so "/%70rojects/…" is a project's
    // screen too. A path that does not decode is read as it was written.
    try {
        path = decodeURI(path);
    } catch {
        // As written.
    }
    const match = DEMO_ADDRESS.exec(path);
    if (!match) return null;
    const lower = path.toLowerCase();
    return {
        id: match[2] ?? null,
        locale: (match[1]?.toLowerCase() as Locale | undefined) ?? DEFAULT_LOCALE,
        kind: lower.endsWith(".csv") ? "csv" : lower.endsWith(".data") ? "data" : "page",
    };
}

// The session cookie's name (apps/api/src/app.ts), present or not: its value
// is the API's to judge.
const SESSION = /(?:^|;\s*)analyticstrend_session=/;

const one = (value: string | string[] | undefined): string | null =>
    Array.isArray(value) ? value.join(",") : (value ?? null);

/**
 * The demo's project ids, as the door knows them: null until the API has
 * answered once, then the last answer, asked for again once it is `ttlMs`
 * old. Never waited for: a request is judged on what is known now.
 */
export function createDemoIds({
    load,
    ttlMs = 60_000,
    retryMs = 5_000,
    now = Date.now,
}: {
    load: () => Promise<string[]>;
    ttlMs?: number;
    retryMs?: number;
    now?: () => number;
}): () => ReadonlySet<string> | null {
    let known: ReadonlySet<string> | null = null;
    let due = Number.NEGATIVE_INFINITY;
    let asking = false;
    const ask = async () => load();

    return () => {
        if (!asking && now() >= due) {
            asking = true;
            ask()
                .then(
                    (ids) => {
                        known = new Set(ids);
                        due = now() + ttlMs;
                    },
                    // The last answer stands, and the API is left alone for a moment.
                    () => {
                        due = now() + retryMs;
                    },
                )
                .finally(() => {
                    asking = false;
                });
        }
        return known;
    };
}

const escape = (text: string) =>
    text
        .replaceAll("&", "&amp;")
        .replaceAll("<", "&lt;")
        .replaceAll(">", "&gt;")
        .replaceAll('"', "&quot;")
        .replaceAll("'", "&#39;");

// The error page's layout (components/error-page.tsx) with nothing to fetch:
// the tokens' colours written out, light and dark.
const STYLE = `:root{color-scheme:light dark;--bg:#fff;--text:#1d1640;--muted:#6b6590;--accent:#6a4cff}@media (prefers-color-scheme:dark){:root{--bg:#111214;--text:#eceef2;--muted:#9a9ea8;--accent:#9d86ff}}body{margin:0;min-height:100vh;display:grid;place-items:center;background:var(--bg);color:var(--text);font-family:system-ui,-apple-system,"Segoe UI",sans-serif;text-align:center}main{padding:48px 16px}.code{margin:0;font-size:clamp(88px,14vw,132px);font-weight:800;line-height:1;letter-spacing:-.04em;color:var(--accent)}h1{margin:24px 0 0;font-size:clamp(30px,4vw,40px)}.divider{width:48px;height:3px;margin:32px auto;border-radius:2px;background:var(--accent)}.line{max-width:30em;margin:0 auto;color:var(--muted);font-size:19px;font-style:italic;line-height:1.55}a{display:inline-block;margin-top:40px;color:var(--accent);font-size:15px}`;

const SHARED = { "cache-control": "no-store", "x-robots-tag": "noindex, nofollow" };
const translators = new Map<Locale, Translator<"common">>();
const pages = new Map<string, string>();

function wordsOf(locale: Locale): Translator<"common"> {
    let t = translators.get(locale);
    if (!t) {
        t = createTranslator(locale, loadMessages(locale, ["common"]), "common");
        translators.set(locale, t);
    }
    return t;
}

// Built once for each language and status, then the same string every time.
function pageOf(locale: Locale, status: number): string {
    const key = `${locale}:${status}`;
    let page = pages.get(key);
    if (!page) {
        const t = wordsOf(locale);
        const home = locale === DEFAULT_LOCALE ? "/" : `/${locale}`;
        page = `<!doctype html><html lang="${locale}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex, nofollow"><title>${escape(`${t("busyTitle")} — ${SITE_NAME}`)}</title><style>${STYLE}</style></head><body><main><p class="code">${status}</p><h1>${escape(t("busyTitle"))}</h1><div class="divider"></div><p class="line">${escape(t("busyLine"))}</p><a href="${home}">${escape(t("takeMeHome"))}</a></main></body></html>`;
        pages.set(key, page);
    }
    return page;
}

// The small page: what a demo page asked for without a good
// pass is answered with. One string for each language, built once, with its
// own style and its one script inside it, so answering with it costs what a
// refusal costs. It is blank until the script has decided, so a person whose
// browser keeps a pass never sees it.
export const DEMO_PASS_STORAGE_KEY = "analyticstrend.demoPass";
const PASS_TRIED_KEY = "analyticstrend.demoPassTried";

const PASS_STYLE = `${STYLE}main{display:none}body.ask main{display:block}.noscript{padding:48px 16px}.failed{display:none;max-width:30em;margin:24px auto 0;font-size:15px}body.failed .failed{display:block}button{margin-top:40px;padding:12px 24px;border:0;border-radius:10px;background:var(--accent);color:var(--bg);font:inherit;font-size:16px;font-weight:600;cursor:pointer}button:disabled{opacity:.6;cursor:default}`;

// In order:
// 1. The address carried a pass, so the server refused it: forget the one
//    kept, and ask once for a new one in its place. Asked already within the
//    last minute, or refused, the button is shown: it never goes round a
//    second time without a press. Whether a pass is good is the server's to
//    say; the browser's clock only decides what to try first.
// 2. A pass is kept and its time is not past: go on with it.
// 3. One is kept and past: ask for a new one in its place, without a press.
// 4. None: the button. A press asks for one.
// Storage that cannot be read or written (private browsing, a blocked frame)
// is the same as nothing kept: the pass then travels in the address only.
// Asking is given up on after eight seconds, so a site that does not answer
// brings the button back and does not leave it switched off.
const PASS_SCRIPT = `(function () {
  var KEY = ${JSON.stringify(DEMO_PASS_STORAGE_KEY)}, TRIED = ${JSON.stringify(PASS_TRIED_KEY)};
  var PARAM = ${JSON.stringify(DEMO_PASS_PARAM)}, HEADER = ${JSON.stringify(DEMO_PASS_HEADER)};
  var url = new URL(location.href);
  var came = url.searchParams.get(PARAM);
  url.searchParams.delete(PARAM);
  var button = document.getElementById("open");
  function kept() { try { return localStorage.getItem(KEY); } catch (e) { return null; } }
  function forget() { try { localStorage.removeItem(KEY); } catch (e) {} }
  function show(failed) { document.body.className = failed ? "ask failed" : "ask"; button.disabled = false; }
  function go(pass) {
    try { localStorage.setItem(KEY, pass); } catch (e) {}
    url.searchParams.set(PARAM, pass);
    location.replace(url.href);
  }
  function ask(old, failed) {
    var headers = {};
    if (old) headers[HEADER] = old;
    var patience = typeof AbortSignal !== "undefined" && AbortSignal.timeout ? AbortSignal.timeout(8000) : undefined;
    fetch("/demo/pass", { method: "POST", headers: headers, cache: "no-store", signal: patience })
      .then(function (answer) { if (!answer.ok) throw 0; return answer.json(); })
      .then(function (given) { if (!given || typeof given.pass !== "string") throw 0; go(given.pass); })
      .catch(failed);
  }
  function good(pass) { var time = Number(String(pass).split(".")[0]); return time > 0 && time * 1000 > Date.now(); }
  button.addEventListener("click", function () { button.disabled = true; ask(null, function () { show(true); }); });
  var old = kept();
  if (came) {
    forget();
    var tried;
    try { tried = Number(sessionStorage.getItem(TRIED)) || 0; } catch (e) { tried = Date.now(); }
    if (Date.now() - tried > 60000) {
      try { sessionStorage.setItem(TRIED, String(Date.now())); } catch (e) {}
      ask(came, function () { show(false); });
    } else show(false);
  } else if (old && good(old)) go(old);
  else if (old) ask(old, function () { forget(); show(false); });
  else show(false);
})();`;

const passPages = new Map<Locale, string>();

function passPageOf(locale: Locale): string {
    let page = passPages.get(locale);
    if (!page) {
        const t = wordsOf(locale);
        const title = escape(t("demoPassTitle"));
        page = `<!doctype html><html lang="${locale}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex, nofollow"><title>${escape(`${t("demoPassTitle")} — ${SITE_NAME}`)}</title><style>${PASS_STYLE}</style></head><body><main><h1>${title}</h1><div class="divider"></div><p class="line">${escape(t("demoPassLine"))}</p><p class="failed" role="alert">${escape(t("demoPassFailed"))}</p><button id="open" type="button">${escape(t("demoPassButton"))}</button></main><noscript><div class="noscript"><h1>${title}</h1><div class="divider"></div><p class="line">${escape(t("demoPassNoScript"))}</p></div></noscript><script>${PASS_SCRIPT}</script></body></html>`;
        passPages.set(locale, page);
    }
    return page;
}

// The page's one script runs because the policy names it by its hash; no
// other script, and nothing from anywhere else, may. It may ask this site for
// a pass, and that is the only connection allowed.
const PASS_PAGE_HEADERS = {
    ...SHARED,
    "content-type": "text/html; charset=utf-8",
    "content-security-policy": `default-src 'none'; style-src 'unsafe-inline'; script-src 'sha256-${createHash("sha256").update(PASS_SCRIPT).digest("base64")}'; connect-src 'self'; base-uri 'none'; form-action 'none'`,
};

// A 403, so the log tells a request without a pass from a screen that was
// given. Never counted: nothing is spent on it.
function passPage(locale: Locale): Answer {
    return { status: 403, headers: PASS_PAGE_HEADERS, body: passPageOf(locale) };
}

// For a screen's data, which the browser's own code asked for: the header
// tells it to get a new pass and ask again (app/lib/demo-pass.ts).
function passWanted(target: Target): Answer {
    return {
        status: 403,
        headers: {
            ...SHARED,
            "content-type": "text/plain; charset=utf-8",
            [DEMO_PASS_HEADER]: "needed",
        },
        body: wordsOf(target.locale)("demoPassFailed"),
    };
}

function json(status: number, body: unknown, retryAfter?: number): Answer {
    const retry: Record<string, string> =
        retryAfter === undefined ? {} : { "retry-after": String(retryAfter) };
    return {
        status,
        headers: { ...SHARED, ...retry, "content-type": "application/json; charset=utf-8" },
        body: JSON.stringify(body),
    };
}

function refusal(status: 404 | 429 | 503, retryAfter: number | null, target: Target): Answer {
    const retry: Record<string, string> =
        retryAfter === null ? {} : { "retry-after": String(retryAfter) };
    // A page a person may be looking at. Anything else is read by code: the
    // dashboard shows its own busy page for a data request's 503.
    if (target.kind === "page") {
        return {
            status,
            headers: {
                ...SHARED,
                ...retry,
                "content-type": "text/html; charset=utf-8",
                "content-security-policy": "default-src 'none'; style-src 'unsafe-inline'",
            },
            body: pageOf(target.locale, status),
        };
    }
    const t = wordsOf(target.locale);
    return {
        status,
        headers: { ...SHARED, ...retry, "content-type": "text/plain; charset=utf-8" },
        body: t(status === 404 ? "notFoundTitle" : "busyLine"),
    };
}

export function createDemoDoor({
    demoIds,
    passes,
    passNeeded = () => process.env.DEMO_PASS !== "off",
    now = Date.now,
    hops = () => Number(process.env.TRUST_PROXY_HOPS ?? 0),
}: {
    demoIds: () => ReadonlySet<string> | null;
    passes: DemoPasses;
    /** DEMO_PASS=off takes the pass out: the door then lets in whoever the limits allow, as it did before. */
    passNeeded?: () => boolean;
    now?: () => number;
    hops?: () => number;
}): DemoDoor {
    // The address is held only as a keyed hash, as the signup limit holds it,
    // and for five minutes. Everyone's limit counts screens under a fixed key:
    // no address, and no hash of one, is held for it. There are two such
    // counts: one for requests with a session and one for the rest, so a
    // session cookie anyone can make up cannot use what pass holders share.
    const perAddress = createSignupLimit({
        max: DEMO_SCREENS_PER_ADDRESS,
        windowMs: ADDRESS_WINDOW_SECONDS * 1000,
        now,
    });
    const everyone = createSignupLimit({
        max: DEMO_SCREENS_PER_MINUTE,
        windowMs: MINUTE_SECONDS * 1000,
        now,
    });
    const asked = createSignupLimit({
        max: DEMO_PASSES_PER_ADDRESS,
        windowMs: ADDRESS_WINDOW_SECONDS * 1000,
        now,
    });

    return ({ method, url, headers }) => {
        const target = targetOf(url);
        if (!target) return null;
        const addressOf = () => clientAddress({ get: (name) => one(headers[name]) }, hops());
        const carried = one(headers[DEMO_PASS_HEADER]);

        // A browser asking for a pass. With none sent, this is the press. With
        // one sent, it is that one being replaced, which only a pass that was
        // ours may be: so a browser that looked at the demo before needs no
        // press, and nobody mints passes from made-up ones.
        if (method?.toUpperCase() === "POST" && PASS_ADDRESS.test(url.split("?")[0] ?? "")) {
            const address = addressOf();
            if (address && asked.take(address) === null)
                return json(429, {}, ADDRESS_WINDOW_SECONDS);
            if (carried !== null && passes.judge(carried) === "not-genuine") return json(403, {});
            return json(200, { pass: passes.issue() });
        }

        const session = SESSION.test(one(headers.cookie) ?? "");
        // Known to be the demo's, or only taken for it.
        let known = true;
        if (target.id !== null) {
            const ids = demoIds();
            // Until the demo's projects are known (the first moments after a
            // start, or an API that is not answering), a project asked for without
            // a session is taken for the demo's: a member has one, and a crawler
            // arriving during a deploy must not find every screen rendered for it.
            if (ids ? !ids.has(target.id) : session) return null;
            known = ids !== null;
        }

        // The demo offers no downloads. Not counted: nothing is spent on it. A
        // project only taken for the demo's may be a member's whose session has run
        // out: its download is counted like a screen and let in, for the loader
        // to say not found or show the way to sign in.
        if (target.kind === "csv" && known) return refusal(404, null, target);

        // Someone signed in is asked for no pass: they may be looking at the demo
        // beside their own projects, and their session is the API's to judge.
        const inAddress = splitPass(url);
        const needed = !session && passNeeded();
        if (needed && passes.judge(carried ?? inAddress.pass) !== "good") {
            if (target.kind === "page") return passPage(target.locale);
            if (target.kind === "data") return passWanted(target);
            return refusal(404, null, target);
        }

        // One address over its own limit is turned away first, without spending
        // everyone's; one turned away because everyone's are used keeps its own.
        const address = addressOf();
        const own = address ? perAddress.take(address) : undefined;
        if (own === null) return refusal(429, ADDRESS_WINDOW_SECONDS, target);
        if (everyone.take(session ? SIGNED_IN : EVERYONE) === null) {
            own?.();
            return refusal(503, MINUTE_SECONDS, target);
        }
        // The app never sees a pass in the address. One that let the request in
        // goes back on a redirect within the demo; any other is only taken out.
        if (inAddress.pass === null) return null;
        return { url: inAddress.url, pass: needed ? inAddress.pass : null };
    };
}

/**
 * The address a redirect goes to, with the pass put back when it is another
 * demo address: /demo answers with a redirect to the demo's first project,
 * and the app, which wrote it, never saw the pass. Any other page, and any
 * other site, is given nothing.
 */
export function keepDemoPass(location: string, pass: string): string {
    // A path on this site: "//elsewhere" and "/\elsewhere" are other sites.
    if (!/^\/(?![/\\])/.test(location)) return location;
    const hashAt = location.indexOf("#");
    const address = hashAt < 0 ? location : location.slice(0, hashAt);
    if (!targetOf(address)) return location;
    const withPass = `${address}${address.includes("?") ? "&" : "?"}${DEMO_PASS_PARAM}=${encodeURIComponent(pass)}`;
    return hashAt < 0 ? withPass : `${withPass}${location.slice(hashAt)}`;
}

async function loadDemoIds(): Promise<string[]> {
    const response = await apiFetch("/api/demo/projects", { signal: AbortSignal.timeout(5_000) });
    if (!response.ok) throw new Error(String(response.status));
    const { projects } = (await response.json()) as { projects: { id: string }[] };
    return projects.map((project) => project.id);
}

// One per server process. In production there are two: the web server, and
// the copy of it the proxy sends the public demo to (the demo service in
// docker-compose.yml). Each counts what reaches it, so someone signed in and
// looking at the demo is counted by the web server's own door. Both sign
// passes with DEMO_PASS_KEY when it is set, so a pass from one is good at the
// other.
export const demoDoor = createDemoDoor({
    demoIds: createDemoIds({ load: loadDemoIds }),
    passes: createDemoPasses({ key: demoPassKey() }),
});
