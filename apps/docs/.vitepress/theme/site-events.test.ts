// @vitest-environment jsdom
import { describe, expect, it, vi } from "vitest";
import { isArticlePath, observeEnd, watchCodeCopies } from "./site-events.ts";

describe("watchCodeCopies", () => {
    it("sends for VitePress's copy button and for nothing else", () => {
        document.body.innerHTML = `<div class="language-js"><button class="copy"></button><pre>x</pre></div><button class="copy">other</button>`;
        const send = vi.fn();
        const stop = watchCodeCopies(document, send);
        (document.querySelector(".language-js > button.copy") as HTMLElement).click();
        (document.querySelector("body > button.copy") as HTMLElement).click();
        (document.querySelector("pre") as HTMLElement).click();
        expect(send).toHaveBeenCalledTimes(1);
        stop();
    });
});

describe("isArticlePath", () => {
    it("is every article but not the index", () => {
        expect(isArticlePath("/docs/articles/track-extension-uninstalls")).toBe(true);
        expect(isArticlePath("/docs/articles/")).toBe(false);
        expect(isArticlePath("/docs/articles")).toBe(false);
        expect(isArticlePath("/docs/guide/goals")).toBe(false);
    });
});

describe("observeEnd", () => {
    it("sends once, the first time the end is seen", () => {
        let callback: (entries: { isIntersecting: boolean }[]) => void = () => {};
        const disconnect = vi.fn();
        class FakeObserver {
            constructor(cb: typeof callback) {
                callback = cb;
            }
            observe() {}
            disconnect = disconnect;
        }
        const send = vi.fn();
        observeEnd(document.body, send, FakeObserver as unknown as typeof IntersectionObserver);
        callback([{ isIntersecting: false }]);
        callback([{ isIntersecting: true }]);
        callback([{ isIntersecting: true }]);
        expect(send).toHaveBeenCalledTimes(1);
        expect(disconnect).toHaveBeenCalled();
    });
});
