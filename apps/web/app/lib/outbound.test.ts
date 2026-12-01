import { afterEach, describe, expect, it, vi } from "vitest";
import { outboundHost, watchOutboundLinks } from "./outbound.ts";

describe("outboundHost", () => {
    it("names a listed site and calls every other one other", () => {
        expect(outboundHost("https://github.com/deasil-org/x", "analyticstrend.com")).toBe(
            "github.com",
        );
        expect(outboundHost("https://news.example/post?id=1", "analyticstrend.com")).toBe("other");
    });

    it("is nothing for this site, a relative link or a non-web link", () => {
        expect(outboundHost("/pricing", "analyticstrend.com")).toBeNull();
        expect(outboundHost("https://analyticstrend.com/docs/", "analyticstrend.com")).toBeNull();
        expect(outboundHost("mailto:hello@analyticstrend.com", "analyticstrend.com")).toBeNull();
    });
});

describe("watchOutboundLinks", () => {
    const stay = (event: Event) => event.preventDefault();
    afterEach(() => {
        document.removeEventListener("click", stay);
        document.body.innerHTML = "";
    });

    it("sends the host for a click on a link off the site, and stops when asked", () => {
        document.body.innerHTML = `<a href="https://www.npmjs.com/package/@analyticstrend/web"><span>npm</span></a><a href="/signup">in</a>`;
        document.addEventListener("click", stay);
        const send = vi.fn();
        const stop = watchOutboundLinks(document, send);
        document.querySelector("span")!.click();
        (document.querySelector('a[href="/signup"]') as HTMLElement).click();
        expect(send).toHaveBeenCalledTimes(1);
        expect(send).toHaveBeenCalledWith("www.npmjs.com");
        stop();
        document.querySelector("span")!.click();
        expect(send).toHaveBeenCalledTimes(1);
    });
});
