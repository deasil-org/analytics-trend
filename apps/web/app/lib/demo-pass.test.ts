import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
    DEMO_PASS_HEADER,
    DEMO_PASS_PARAM,
    DEMO_PASS_STORAGE_KEY as DOOR_KEY,
} from "./demo-door.server.ts";
import {
    askForDemoPass,
    DEMO_PASS_SCRIPT,
    DEMO_PASS_STORAGE_KEY,
    demoPassIsGood,
    installDemoPass,
    readDemoPass,
    setInDemo,
} from "./demo-pass.ts";

// The browser's side of the demo's pass. The door gives a
// demo screen only to a request that carries one, and a browser sends nothing
// from localStorage by itself: so the pass is taken out of the address a page
// arrived at, kept, and given to the links followed and the data asked for.

const SIGNATURE = "a".repeat(43);
const seconds = () => Math.floor(Date.now() / 1000);
const good = (ahead = 3_600) => `${seconds() + ahead}.${SIGNATURE}`;
const runOut = () => `${seconds() - 60}.${SIGNATURE}`;
const at = (address: string) => history.replaceState(null, "", address);
const runScript = () => new Function(DEMO_PASS_SCRIPT)();
const settle = () => new Promise((resolve) => setTimeout(resolve, 0));
const pass = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });

let go: ReturnType<typeof vi.fn<(href: string) => void>>;
let reload: ReturnType<typeof vi.fn<() => void>>;
let network: ReturnType<typeof vi.fn<typeof fetch>>;
let uninstall: () => void;
const realFetch = globalThis.fetch;

beforeEach(() => {
    localStorage.clear();
    delete (window as { __atDemoPass?: string }).__atDemoPass;
    document.body.innerHTML = "";
    at("/");
    go = vi.fn();
    reload = vi.fn();
    network = vi.fn<typeof fetch>(async () => pass({ pass: "NEW" }));
    window.fetch = network;
    setInDemo(false);
    uninstall = installDemoPass({ go, reload });
});

afterEach(() => {
    uninstall();
    window.fetch = realFetch;
    vi.restoreAllMocks();
});

function link(href: string, attributes: Record<string, string> = {}) {
    const anchor = document.createElement("a");
    anchor.setAttribute("href", href);
    for (const [name, value] of Object.entries(attributes)) anchor.setAttribute(name, value);
    anchor.innerHTML = "<span>Journeys</span>";
    document.body.append(anchor);
    return anchor;
}

// Follows a link as a person does, and reports where the browser was about to
// go: the link's address at the moment the click got past every listener.
function follow(anchor: HTMLAnchorElement, init: MouseEventInit = {}, type = "click") {
    let followed: string | null = null;
    const last = (event: Event) => {
        if (!event.defaultPrevented) followed = anchor.getAttribute("href");
        event.preventDefault();
    };
    window.addEventListener(type, last);
    anchor
        .querySelector("span")!
        .dispatchEvent(
            new MouseEvent(type, { bubbles: true, cancelable: true, button: 0, ...init }),
        );
    window.removeEventListener(type, last);
    return followed as string | null;
}

describe("the names the browser and the door share", () => {
    it("are the same on both sides", () => {
        expect(DEMO_PASS_STORAGE_KEY).toBe(DOOR_KEY);
        expect(DEMO_PASS_SCRIPT).toContain(JSON.stringify(DEMO_PASS_PARAM));
        expect(DEMO_PASS_HEADER).toBe("x-demo-pass");
    });
});

describe("the script in the document's head", () => {
    it("takes the pass out of the address and keeps it", () => {
        const given = good();
        at(`/projects/p-demo/journeys?range=7&pass=${given}#top`);
        runScript();
        expect(`${location.pathname}${location.search}${location.hash}`).toBe(
            "/projects/p-demo/journeys?range=7#top",
        );
        expect(localStorage.getItem(DEMO_PASS_STORAGE_KEY)).toBe(given);
        expect(readDemoPass()).toBe(given);
    });

    it("keeps the pass that lasts longer", () => {
        const longer = good(7_000);
        localStorage.setItem(DEMO_PASS_STORAGE_KEY, longer);
        at(`/fr/projects/p-demo?pass=${good(3_000)}`);
        runScript();
        expect(location.search).toBe("");
        expect(localStorage.getItem(DEMO_PASS_STORAGE_KEY)).toBe(longer);
    });

    // Anyone can write a link. One that is not a pass, or is dated beyond what
    // the server gives, must not push out the pass a browser holds.
    it("does not keep what is not a pass", () => {
        const kept = good();
        localStorage.setItem(DEMO_PASS_STORAGE_KEY, kept);
        for (const made of [
            "9999999999.nonsense",
            `${seconds() + 90 * 86_400}.${SIGNATURE}`,
            "<script>",
        ]) {
            at(`/projects/p-demo?pass=${encodeURIComponent(made)}`);
            runScript();
            expect(location.search, made).toBe("");
            expect(localStorage.getItem(DEMO_PASS_STORAGE_KEY), made).toBe(kept);
        }
    });

    it("does nothing to an address without a pass, or to a page that is not the demo's", () => {
        at("/projects/p-demo/journeys?range=7");
        runScript();
        expect(location.search).toBe("?range=7");
        at(`/reset-password?pass=${good()}`);
        runScript();
        expect(location.search).toContain("pass=");
        expect(localStorage.getItem(DEMO_PASS_STORAGE_KEY)).toBeNull();
    });

    it("does not throw when storage does, and the pass is still to hand for this page", () => {
        const given = good();
        vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
            throw new Error("The operation is insecure.");
        });
        vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
            throw new Error("The operation is insecure.");
        });
        at(`/projects/p-demo?pass=${given}`);
        expect(runScript).not.toThrow();
        expect(location.search).toBe("");
        expect(readDemoPass()).toBe(given);
    });
});

describe("a pass, as the browser reads it", () => {
    it("is good until its time", () => {
        expect(demoPassIsGood(good())).toBe(true);
        expect(demoPassIsGood(runOut())).toBe(false);
        expect(demoPassIsGood(null)).toBe(false);
        expect(demoPassIsGood("nonsense")).toBe(false);
    });
});

describe("following a link", () => {
    it("gives a demo link the pass for that click, and leaves the link as it was", async () => {
        setInDemo(true);
        const kept = good();
        localStorage.setItem(DEMO_PASS_STORAGE_KEY, kept);
        const anchor = link("/projects/p-demo/journeys?range=7");
        expect(follow(anchor)).toBe(`/projects/p-demo/journeys?range=7&pass=${kept}`);
        await settle();
        expect(anchor.getAttribute("href")).toBe("/projects/p-demo/journeys?range=7");
        expect(network).not.toHaveBeenCalled();
        expect(go).not.toHaveBeenCalled();
    });

    it("does the same for a link opened in a new tab", () => {
        setInDemo(true);
        const kept = good();
        localStorage.setItem(DEMO_PASS_STORAGE_KEY, kept);
        expect(follow(link("/fr/projects/p-demo/events"), { ctrlKey: true })).toBe(
            `/fr/projects/p-demo/events?pass=${kept}`,
        );
        expect(follow(link("/projects/p-demo/pages"), { button: 1 }, "auxclick")).toBe(
            `/projects/p-demo/pages?pass=${kept}`,
        );
    });

    // The press: a person following the site's own link to the demo.
    it("holds a plain click with no pass, asks for one, and goes with it", async () => {
        expect(follow(link("/demo"))).toBeNull();
        expect(network).toHaveBeenCalledExactlyOnceWith(
            "/demo/pass",
            expect.objectContaining({ method: "POST", headers: {}, cache: "no-store" }),
        );
        // A site that does not answer must not hold the click for ever.
        expect((network.mock.calls[0]![1] as RequestInit).signal).toBeInstanceOf(AbortSignal);
        await settle();
        expect(localStorage.getItem(DEMO_PASS_STORAGE_KEY)).toBe("NEW");
        expect(go).toHaveBeenCalledExactlyOnceWith("/demo?pass=NEW");
    });

    it("asks with the pass that ran out, and afresh when that one is refused", async () => {
        const old = runOut();
        localStorage.setItem(DEMO_PASS_STORAGE_KEY, old);
        network.mockImplementationOnce(async () => pass({}, 403));
        expect(follow(link("/de/demo"))).toBeNull();
        await settle();
        expect(network.mock.calls.map(([, init]) => (init as RequestInit).headers)).toEqual([
            { "x-demo-pass": old },
            {},
        ]);
        expect(go).toHaveBeenCalledExactlyOnceWith("/de/demo?pass=NEW");
    });

    it("goes without one when asking fails: the small page takes it from there", async () => {
        network.mockImplementation(async () => Promise.reject(new TypeError("Failed to fetch")));
        expect(follow(link("/demo"))).toBeNull();
        await settle();
        expect(go).toHaveBeenCalledExactlyOnceWith("/demo");
    });

    it("leaves a click with a modifier, a target or a download alone when there is no pass", async () => {
        expect(follow(link("/demo"), { ctrlKey: true })).toBe("/demo");
        expect(follow(link("/demo"), { metaKey: true })).toBe("/demo");
        expect(follow(link("/demo"), { shiftKey: true })).toBe("/demo");
        expect(follow(link("/demo", { target: "_blank" }))).toBe("/demo");
        expect(follow(link("/demo", { download: "" }))).toBe("/demo");
        await settle();
        expect(network).not.toHaveBeenCalled();
        expect(go).not.toHaveBeenCalled();
    });

    // Outside the demo, /projects/… is a member's own project.
    it("leaves a project's link alone outside the demo, pass or none", async () => {
        expect(follow(link("/projects/p-mine/events"))).toBe("/projects/p-mine/events");
        localStorage.setItem(DEMO_PASS_STORAGE_KEY, good());
        expect(follow(link("/projects/p-mine/events"))).toBe("/projects/p-mine/events");
        await settle();
        expect(network).not.toHaveBeenCalled();
        expect(go).not.toHaveBeenCalled();
    });

    it("leaves every other page, every other site and a click already dealt with alone", async () => {
        setInDemo(true);
        localStorage.setItem(DEMO_PASS_STORAGE_KEY, good());
        expect(follow(link("/pricing"))).toBe("/pricing");
        expect(follow(link("/demonstration"))).toBe("/demonstration");
        expect(follow(link("https://elsewhere.example/projects/p-demo"))).toBe(
            "https://elsewhere.example/projects/p-demo",
        );
        expect(follow(link("/projects/p-demo/sources.csv"))).toBe("/projects/p-demo/sources.csv");

        const anchor = link("/projects/p-demo/journeys");
        anchor.addEventListener("click", (event) => event.preventDefault());
        expect(follow(anchor)).toBeNull();
        expect(anchor.getAttribute("href")).toBe("/projects/p-demo/journeys");
        await settle();
        expect(go).not.toHaveBeenCalled();
    });
});

describe("a screen's data", () => {
    const DATA = "/projects/p-demo/journeys.data?range=30&_routes=routes%2Fjourneys";
    const needed = () => new Response("", { status: 403, headers: { "x-demo-pass": "needed" } });
    const sent = (call: number) =>
        new Headers((network.mock.calls[call]![1] as RequestInit).headers).get("x-demo-pass");

    it("is asked for with the pass", async () => {
        setInDemo(true);
        const kept = good();
        localStorage.setItem(DEMO_PASS_STORAGE_KEY, kept);
        network.mockImplementation(async () => new Response("data"));
        const answer = await window.fetch(new URL(DATA, location.origin), {
            signal: new AbortController().signal,
        });
        expect(await answer.text()).toBe("data");
        expect(network).toHaveBeenCalledTimes(1);
        expect(sent(0)).toBe(kept);
        expect((network.mock.calls[0]![1] as RequestInit).signal).toBeDefined();
    });

    it("is asked for again, once, with a new pass when the old one is refused", async () => {
        setInDemo(true);
        localStorage.setItem(DEMO_PASS_STORAGE_KEY, runOut());
        network
            .mockImplementationOnce(async () => needed())
            .mockImplementationOnce(async () => pass({ pass: "NEW" }))
            .mockImplementationOnce(async () => new Response("data"));
        const answer = await window.fetch(DATA);
        expect(await answer.text()).toBe("data");
        expect(network.mock.calls[1]![0]).toBe("/demo/pass");
        expect(sent(2)).toBe("NEW");
        expect(reload).not.toHaveBeenCalled();
    });

    it("reloads the page when the new pass is refused too, or none is given", async () => {
        setInDemo(true);
        network.mockImplementation(async (input) =>
            String(input).includes("/demo/pass") ? pass({ pass: "NEW" }) : needed(),
        );
        expect((await window.fetch(DATA)).status).toBe(403);
        expect(reload).toHaveBeenCalledTimes(1);

        network.mockImplementation(async (input) =>
            String(input).includes("/demo/pass") ? pass({}, 429) : needed(),
        );
        expect((await window.fetch(DATA)).status).toBe(403);
        expect(reload).toHaveBeenCalledTimes(2);
    });

    it("leaves every other request as it was", async () => {
        localStorage.setItem(DEMO_PASS_STORAGE_KEY, good());
        network.mockImplementation(async () => new Response("ok"));
        const init = { headers: { accept: "text/x-script" } };
        // Outside the demo: a member's own project.
        await window.fetch(DATA, init);
        setInDemo(true);
        await window.fetch("/api/projects", init);
        await window.fetch("https://elsewhere.example/projects/p-demo/journeys.data", init);
        await window.fetch("/projects/p-demo/journeys.data", { method: "POST", body: "x" });
        for (const [, sentInit] of network.mock.calls)
            expect(new Headers((sentInit as RequestInit).headers).has("x-demo-pass")).toBe(false);
        expect(network.mock.calls[0]![1]).toBe(init);
    });
});

describe("asking for a pass", () => {
    it("keeps what it is given", async () => {
        expect(await askForDemoPass()).toBe("NEW");
        expect(readDemoPass()).toBe("NEW");
    });

    it("gives nothing when the site does not", async () => {
        network.mockImplementation(async () => pass({}, 429));
        expect(await askForDemoPass()).toBeNull();
        network.mockImplementation(async () => new Response("<html>"));
        expect(await askForDemoPass()).toBeNull();
        expect(readDemoPass()).toBeNull();
    });
});

// A screen's filter (the goal picker) is a plain form that loads the page
// again. It is given the pass as it is sent, so that is one request too.
describe("sending a filter", () => {
    function filter(attributes: Record<string, string> = {}) {
        const form = document.createElement("form");
        for (const [name, value] of Object.entries(attributes)) form.setAttribute(name, value);
        form.innerHTML =
            '<input type="hidden" name="range" value="7"><select name="goal"><option value="g1" selected>Signup</option></select>';
        document.body.append(form);
        return form;
    }

    // What the browser was about to send when the form got past every listener.
    function send(form: HTMLFormElement) {
        let fields: string[] | null = null;
        const last = (event: Event) => {
            if (!event.defaultPrevented)
                fields = [...new FormData(form).entries()].map(
                    ([name, value]) => `${name}=${String(value)}`,
                );
            event.preventDefault();
        };
        window.addEventListener("submit", last);
        form.requestSubmit();
        window.removeEventListener("submit", last);
        return fields as string[] | null;
    }

    it("sends the pass with it, and leaves the form as it was", async () => {
        setInDemo(true);
        at("/projects/p-demo/goals?range=7");
        const kept = good();
        localStorage.setItem(DEMO_PASS_STORAGE_KEY, kept);
        const form = filter({ method: "get" });
        expect(send(form)).toEqual(["range=7", "goal=g1", `pass=${kept}`]);
        await settle();
        expect(send(form)).toEqual(["range=7", "goal=g1", `pass=${kept}`]);
        await settle();
        expect(form.querySelectorAll("[name=pass]")).toHaveLength(0);
    });

    it("leaves a form alone outside the demo, without a good pass, when it posts, and when it goes elsewhere", () => {
        at("/projects/p-demo/goals");
        localStorage.setItem(DEMO_PASS_STORAGE_KEY, good());
        expect(send(filter())).toEqual(["range=7", "goal=g1"]);

        setInDemo(true);
        expect(send(filter({ method: "post" }))).toEqual(["range=7", "goal=g1"]);
        expect(send(filter({ action: "/pricing" }))).toEqual(["range=7", "goal=g1"]);
        expect(send(filter({ action: "https://elsewhere.example/projects/p-demo" }))).toEqual([
            "range=7",
            "goal=g1",
        ]);

        localStorage.setItem(DEMO_PASS_STORAGE_KEY, runOut());
        expect(send(filter())).toEqual(["range=7", "goal=g1"]);
    });
});
