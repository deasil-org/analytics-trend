import { DEFAULT_LOCALE, LOCALES } from "../i18n/locales.ts";

// The browser's side of the demo's pass. The door gives a
// demo screen only to a request that carries a pass (demo-door.server.ts),
// and the pass is kept in localStorage, never in a cookie: the public pages
// set none. A browser sends a cookie by
// itself and sends nothing from localStorage, so this is what sends it:
//
// - DEMO_PASS_SCRIPT, in the document's head, takes the pass out of the
//   address a page arrived at and keeps it. The address a person sees, copies
//   or reloads never has it, and neither does anything read from the address
//   afterwards, our own analytics included.
// - installDemoPass gives it to a demo link at the moment it is followed, to a
//   filter as it is sent, and to a screen's data when the dashboard asks.
//
// The pass says when it stops being good and nothing else, and is the same
// for everyone who asked within the same hour (demo-pass.server.ts).

// The same names as the door's: demo-pass.test.ts holds the two together.
export const DEMO_PASS_STORAGE_KEY = "analyticstrend.demoPass";
const HEADER = "x-demo-pass";
const PARAM = "pass";
const PASS_PATH = "/demo/pass";

const PREFIXES = LOCALES.filter((locale) => locale !== DEFAULT_LOCALE).join("|");
// The site's own way in: /demo, in any language.
const DEMO_ENTRY = new RegExp(`^/(?:(?:${PREFIXES})/)?demo/?$`, "i");
// Any demo address, as the door reads one.
const DEMO_ADDRESS = new RegExp(`^/(?:(?:${PREFIXES})/)?(?:demo|projects/[^/.]+)(?=[/.]|$)`, "i");

// What a pass looks like, and the furthest ahead the server dates one (two
// hours) with an hour to spare for a clock that is off. Anyone can write a
// link: one that is not a pass must not push out the pass a browser holds.
const FORM = String.raw`/^\d{1,12}\.[A-Za-z0-9_-]{43}$/`;
const FURTHEST_AHEAD_MS = 3 * 3_600_000;

// The page's own copy, for a browser whose storage cannot be used (private
// browsing, a blocked frame): the pass then lasts as long as the page, and
// travels on in the links followed from it.
type Stash = { __atDemoPass?: string };

/**
 * For the document's head, before anything else runs. Only on a demo
 * address: `pass` in any other page's address is that page's business. The
 * try/catch is not optional, as for the theme's script: an exception in the
 * head would take the page with it.
 */
export const DEMO_PASS_SCRIPT = String.raw`
try {
  var u = new URL(location.href), p = u.searchParams.get(${JSON.stringify(PARAM)});
  if (p !== null && /^\/(?:(?:${PREFIXES})\/)?(?:demo|projects)(?:[\/.]|$)/i.test(u.pathname)) {
    u.searchParams.delete(${JSON.stringify(PARAM)});
    history.replaceState(history.state, "", u.pathname + u.search + u.hash);
    var t = parseInt(p, 10);
    if (${FORM}.test(p) && t * 1000 < Date.now() + ${FURTHEST_AHEAD_MS}) {
      window.__atDemoPass = p;
      try {
        var k = localStorage.getItem(${JSON.stringify(DEMO_PASS_STORAGE_KEY)});
        if (!k || !(parseInt(k, 10) >= t)) localStorage.setItem(${JSON.stringify(DEMO_PASS_STORAGE_KEY)}, p);
      } catch (e) {}
    }
  }
} catch (e) {}
`;

let remembered: string | null = null;

/** The pass this browser holds, good or not. Never throws. */
export function readDemoPass(): string | null {
    try {
        const stored = localStorage.getItem(DEMO_PASS_STORAGE_KEY);
        if (stored) return stored;
    } catch {
        // Storage can be unreadable entirely: what this page was given stands.
    }
    return (
        remembered ??
        (typeof window === "undefined" ? null : ((window as Stash).__atDemoPass ?? null))
    );
}

function keep(pass: string): void {
    try {
        localStorage.setItem(DEMO_PASS_STORAGE_KEY, pass);
        remembered = null;
    } catch {
        // Storage cannot hold it: remembered for this page only.
        remembered = pass;
    }
}

/** Whether a pass's time is still ahead, by this browser's clock. The server has the last word. */
export function demoPassIsGood(pass: string | null, now: number = Date.now()): boolean {
    const time = pass ? Number.parseInt(pass, 10) : Number.NaN;
    return time * 1000 > now;
}

// A site that does not answer must not hold a person's click: after four
// seconds the browser goes on without a pass, and the small page takes it
// from there. A browser too old to count the seconds waits as it would have.
const PATIENCE_MS = 4_000;

async function ask(old: string | null): Promise<Response> {
    const signal =
        typeof AbortSignal !== "undefined" && "timeout" in AbortSignal
            ? AbortSignal.timeout(PATIENCE_MS)
            : undefined;
    return window.fetch(PASS_PATH, {
        method: "POST",
        headers: old ? { [HEADER]: old } : {},
        cache: "no-store",
        signal,
    });
}

/**
 * Asks the site for a pass and keeps it; null when none was given. With the
 * pass held before, it is that one being replaced. When the site refuses to
 * replace it (it was signed with a key the server no longer has), a new one
 * is asked for outright: whoever is asking here is acting on a page of ours.
 */
export async function askForDemoPass(old?: string | null): Promise<string | null> {
    try {
        let answer = await ask(old ?? null);
        if (answer.status === 403 && old) answer = await ask(null);
        if (!answer.ok) return null;
        const given = (await answer.json()) as { pass?: unknown };
        if (typeof given.pass !== "string") return null;
        keep(given.pass);
        return given.pass;
    } catch {
        return null;
    }
}

let inDemo = false;

/**
 * Said by the dashboard's shell while a demo screen is on the page. Outside
 * it, /projects/… is a member's own project and none of this touches it.
 */
export function setInDemo(value: boolean): void {
    inDemo = value;
}

function concerned(url: URL): boolean {
    if (url.origin !== location.origin) return false;
    return DEMO_ENTRY.test(url.pathname) || (inDemo && DEMO_ADDRESS.test(url.pathname));
}

const within = (url: URL) => `${url.pathname}${url.search}${url.hash}`;

function withPass(url: URL, pass: string): string {
    const next = new URL(url.href);
    next.searchParams.set(PARAM, pass);
    return within(next);
}

/**
 * Once, from the root. Listens on `window`, after React's own listeners on
 * the document: a click or a request React Router has already taken for
 * itself is left to it. Returns what undoes it.
 */
export function installDemoPass({
    go = (href: string) => location.assign(href),
    reload = () => location.reload(),
}: { go?: (href: string) => void; reload?: () => void } = {}): () => void {
    function followed(event: MouseEvent): void {
        if (event.defaultPrevented) return;
        const anchor = event.target instanceof Element ? event.target.closest("a[href]") : null;
        if (!(anchor instanceof HTMLAnchorElement)) return;
        const url = new URL(anchor.href, location.href);
        // The demo offers no downloads, with a pass or without.
        if (!concerned(url) || url.pathname.toLowerCase().endsWith(".csv")) return;

        const held = readDemoPass();
        if (demoPassIsGood(held)) {
            // For this click only, so a link copied from the page has no pass.
            const written = anchor.getAttribute("href")!;
            anchor.setAttribute("href", withPass(url, held!));
            setTimeout(() => anchor.setAttribute("href", written), 0);
            return;
        }

        // No good pass: this click is the press. Only a plain one is held; a
        // link opened in a new tab or window goes as it is, and meets the small
        // page there.
        const plain =
            event.type === "click" &&
            event.button === 0 &&
            !event.metaKey &&
            !event.ctrlKey &&
            !event.shiftKey &&
            !event.altKey &&
            !anchor.target &&
            !anchor.hasAttribute("download");
        if (!plain) return;
        event.preventDefault();
        void askForDemoPass(held).then((pass) => go(pass ? withPass(url, pass) : within(url)));
    }

    // A screen's filter is a plain form that loads the page again with what was
    // chosen. It carries the pass for that one sending, in a field taken out
    // again at once. Without a good pass it goes as it is, and the small page
    // takes it from there.
    function sent(event: SubmitEvent): void {
        if (!inDemo || event.defaultPrevented) return;
        const form = event.target;
        if (!(form instanceof HTMLFormElement) || form.method.toLowerCase() !== "get") return;
        if (!concerned(new URL(form.action, location.href))) return;
        const held = readDemoPass();
        if (!demoPassIsGood(held)) return;
        const field = document.createElement("input");
        field.type = "hidden";
        field.name = PARAM;
        field.value = held!;
        form.append(field);
        setTimeout(() => field.remove(), 0);
    }

    // A screen's data, which the dashboard asks for itself when a control moves
    // without loading a page. React Router gives no way to add a header to it,
    // so the page's fetch is wrapped, for these requests and no others.
    const original = window.fetch;
    const wrapped: typeof fetch = async function (this: unknown, input, init) {
        const send = (extra?: RequestInit) => original.call(window, input, extra ?? init);
        const method = (
            init?.method ?? (input instanceof Request ? input.method : "GET")
        ).toUpperCase();
        let url: URL;
        try {
            url = new URL(input instanceof Request ? input.url : String(input), location.href);
        } catch {
            return send();
        }
        if (
            !inDemo ||
            method !== "GET" ||
            url.origin !== location.origin ||
            !url.pathname.endsWith(".data") ||
            !DEMO_ADDRESS.test(url.pathname)
        ) {
            return send();
        }

        const carrying = (pass: string | null) => {
            const headers = new Headers(
                init?.headers ?? (input instanceof Request ? input.headers : undefined),
            );
            if (pass) headers.set(HEADER, pass);
            return send({ ...init, headers });
        };
        const wanted = (answer: Response) =>
            answer.status === 403 && answer.headers.get(HEADER) === "needed";

        const held = readDemoPass();
        const answer = await carrying(held);
        if (!wanted(answer)) return answer;
        // The pass ran out while the screen was open, or the server no longer
        // knows its key. Once more with a new one; after that, the page itself
        // is asked for again, and the small page takes it from there.
        const fresh = await askForDemoPass(held);
        if (!fresh) {
            reload();
            return answer;
        }
        const again = await carrying(fresh);
        if (wanted(again)) reload();
        return again;
    };
    window.fetch = wrapped;

    window.addEventListener("click", followed);
    window.addEventListener("auxclick", followed);
    window.addEventListener("submit", sent);
    return () => {
        window.removeEventListener("click", followed);
        window.removeEventListener("auxclick", followed);
        window.removeEventListener("submit", sent);
        if (window.fetch === wrapped) window.fetch = original;
    };
}
