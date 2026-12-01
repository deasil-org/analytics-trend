import { describe, expect, it, vi } from "vitest";
import { createDemoDoor, DEMO_PASS_STORAGE_KEY } from "./demo-door.server.ts";
import { createDemoPasses } from "./demo-pass.server.ts";

// The small page's one script (demo-door.server.ts), run as a browser runs
// it: against the page itself, with the browser's address, storage and
// network stood in for, so that where it goes and what it asks can be seen.

const passes = createDemoPasses({ key: Buffer.alloc(32, 7) });
const door = createDemoDoor({
    demoIds: () => new Set(["p-demo"]),
    passes,
    passNeeded: () => true,
    hops: () => 1,
});
const PAGE = (door({ url: "/projects/p-demo/journeys", headers: {} }) as { body: string }).body;
const SCRIPT = /<script>([\s\S]*?)<\/script>/.exec(PAGE)![1]!;
const TRIED = "analyticstrend.demoPassTried";
const SITE = "https://analyticstrend.com";
const RUN_OUT = "1000.long-ago";

function storage(initial: Record<string, string>, blocked: boolean) {
    const held = new Map(Object.entries(initial));
    const use = <T>(work: () => T): T => {
        if (blocked) throw new Error("The operation is insecure.");
        return work();
    };
    return {
        held,
        getItem: (key: string) => use(() => held.get(key) ?? null),
        setItem: (key: string, value: string) => use(() => void held.set(key, value)),
        removeItem: (key: string) => use(() => void held.delete(key)),
    };
}

type Setting = {
    kept?: string;
    tried?: number;
    answer?: () => Promise<Response>;
    blocked?: boolean;
};

function open(address: string, { kept, tried, answer, blocked = false }: Setting = {}) {
    const document = new DOMParser().parseFromString(PAGE, "text/html");
    const location = { href: `${SITE}${address}`, replace: vi.fn<(url: string) => void>() };
    const localStorage = storage(kept ? { [DEMO_PASS_STORAGE_KEY]: kept } : {}, blocked);
    const sessionStorage = storage(tried ? { [TRIED]: String(tried) } : {}, blocked);
    const fetch = vi.fn<
        (
            url: string,
            init: { method: string; headers: Record<string, string> },
        ) => Promise<Response>
    >(answer ?? (async () => new Response(JSON.stringify({ pass: "NEW" }), { status: 200 })));
    new Function("location", "document", "localStorage", "sessionStorage", "fetch", SCRIPT)(
        location,
        document,
        localStorage,
        sessionStorage,
        fetch,
    );
    const button = document.getElementById("open") as HTMLButtonElement;
    return {
        document,
        location,
        localStorage,
        sessionStorage,
        fetch,
        button,
        shown: () => document.body.className,
    };
}

const settle = () => new Promise((resolve) => setTimeout(resolve, 0));
const refused = (status: number) => async () => new Response("{}", { status });

describe("the small page's script", () => {
    it("shows the button when nothing is kept, and asks for nothing", () => {
        const page = open("/projects/p-demo/journeys?range=7");
        expect(page.shown()).toBe("ask");
        expect(page.fetch).not.toHaveBeenCalled();
        expect(page.location.replace).not.toHaveBeenCalled();
    });

    it("goes on with a kept pass that is still good, and shows nothing", () => {
        const pass = passes.issue();
        const page = open("/projects/p-demo/journeys?range=7", { kept: pass });
        expect(page.location.replace).toHaveBeenCalledExactlyOnceWith(
            `${SITE}/projects/p-demo/journeys?range=7&pass=${pass}`,
        );
        expect(page.fetch).not.toHaveBeenCalled();
        expect(page.shown()).toBe("");
    });

    it("replaces a kept pass that has run out, without a press", async () => {
        const page = open("/projects/p-demo", { kept: RUN_OUT });
        expect(page.fetch).toHaveBeenCalledExactlyOnceWith(
            "/demo/pass",
            expect.objectContaining({
                method: "POST",
                headers: { "x-demo-pass": RUN_OUT },
                cache: "no-store",
            }),
        );
        await settle();
        expect(page.localStorage.held.get(DEMO_PASS_STORAGE_KEY)).toBe("NEW");
        expect(page.location.replace).toHaveBeenCalledExactlyOnceWith(
            `${SITE}/projects/p-demo?pass=NEW`,
        );
        expect(page.shown()).toBe("");
    });

    it("shows the button when the one that ran out cannot be replaced, and forgets it", async () => {
        const page = open("/projects/p-demo", { kept: RUN_OUT, answer: refused(403) });
        await settle();
        expect(page.shown()).toBe("ask");
        expect(page.localStorage.held.has(DEMO_PASS_STORAGE_KEY)).toBe(false);
        expect(page.location.replace).not.toHaveBeenCalled();
    });

    it("asks on a press, keeps what it is given and goes", async () => {
        const page = open("/fr/projects/p-demo/events");
        page.button.click();
        expect(page.button.disabled).toBe(true);
        expect(page.fetch).toHaveBeenCalledExactlyOnceWith(
            "/demo/pass",
            expect.objectContaining({ method: "POST", headers: {}, cache: "no-store" }),
        );
        // A site that does not answer must not leave the button switched off for ever.
        expect((page.fetch.mock.calls[0]![1] as { signal?: unknown }).signal).toBeInstanceOf(
            AbortSignal,
        );
        await settle();
        expect(page.localStorage.held.get(DEMO_PASS_STORAGE_KEY)).toBe("NEW");
        expect(page.location.replace).toHaveBeenCalledExactlyOnceWith(
            `${SITE}/fr/projects/p-demo/events?pass=NEW`,
        );
    });

    it.each([
        ["is refused", refused(429)],
        ["cannot reach the site", async () => Promise.reject(new TypeError("Failed to fetch"))],
        ["is answered with something else", async () => new Response("<html>", { status: 200 })],
    ])("says so when a press %s, and can be pressed again", async (_what, answer) => {
        const page = open("/projects/p-demo", { answer });
        page.button.click();
        await settle();
        expect(page.shown()).toBe("ask failed");
        expect(page.button.disabled).toBe(false);
        expect(page.location.replace).not.toHaveBeenCalled();
        expect(page.localStorage.held.has(DEMO_PASS_STORAGE_KEY)).toBe(false);
    });

    // The server refused the pass in the address: the browser's clock is
    // wrong, or the key changed at a deploy. Once round, then the button.
    it("asks once for a new pass when the server refused the one in the address", async () => {
        const page = open("/projects/p-demo?range=7&pass=OLD", { kept: "OLD" });
        expect(page.fetch).toHaveBeenCalledExactlyOnceWith(
            "/demo/pass",
            expect.objectContaining({
                method: "POST",
                headers: { "x-demo-pass": "OLD" },
                cache: "no-store",
            }),
        );
        expect(Number(page.sessionStorage.held.get(TRIED))).toBeGreaterThan(Date.now() - 5_000);
        await settle();
        expect(page.location.replace).toHaveBeenCalledExactlyOnceWith(
            `${SITE}/projects/p-demo?range=7&pass=NEW`,
        );
    });

    it("never goes round a second time without a press", async () => {
        const page = open("/projects/p-demo?pass=NEW", { kept: "NEW", tried: Date.now() - 5_000 });
        await settle();
        expect(page.fetch).not.toHaveBeenCalled();
        expect(page.location.replace).not.toHaveBeenCalled();
        expect(page.shown()).toBe("ask");
        expect(page.localStorage.held.has(DEMO_PASS_STORAGE_KEY)).toBe(false);
    });

    it("shows the button when the refused pass cannot be replaced", async () => {
        const page = open("/projects/p-demo?pass=OLD", { kept: "OLD", answer: refused(403) });
        await settle();
        expect(page.shown()).toBe("ask");
        expect(page.location.replace).not.toHaveBeenCalled();
    });

    // Private browsing, or a frame the browser has blocked: reading storage
    // throws. The pass then travels in the address only.
    it("works when the browser's storage cannot be used", async () => {
        const page = open("/projects/p-demo", { blocked: true });
        expect(page.shown()).toBe("ask");
        page.button.click();
        await settle();
        expect(page.location.replace).toHaveBeenCalledExactlyOnceWith(
            `${SITE}/projects/p-demo?pass=NEW`,
        );

        const again = open("/projects/p-demo?pass=NEW", { blocked: true });
        await settle();
        expect(again.fetch).not.toHaveBeenCalled();
        expect(again.shown()).toBe("ask");
    });
});
