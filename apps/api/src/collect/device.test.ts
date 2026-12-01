import { describe, expect, it } from "vitest";
import { classifyUserAgent, isBotUserAgent } from "./device.ts";

const CHROME_WINDOWS =
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/129.0.0.0 Safari/537.36";

// Real strings, one per family and device type.
const CASES: [string, string, string, string, string][] = [
    ["Chrome on Windows", CHROME_WINDOWS, "Chrome", "Windows", "desktop"],
    ["Edge", `${CHROME_WINDOWS} Edg/129.0.0.0`, "Edge", "Windows", "desktop"],
    ["Opera", `${CHROME_WINDOWS} OPR/114.0.0.0`, "Opera", "Windows", "desktop"],
    [
        "Yandex",
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 YaBrowser/24.7.0.0 Safari/537.36",
        "Yandex",
        "Windows",
        "desktop",
    ],
    [
        "Firefox on Linux",
        "Mozilla/5.0 (X11; Linux x86_64; rv:130.0) Gecko/20100101 Firefox/130.0",
        "Firefox",
        "Linux",
        "desktop",
    ],
    [
        "Safari on macOS",
        "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.6 Safari/605.1.15",
        "Safari",
        "macOS",
        "desktop",
    ],
    [
        "Safari on iPhone",
        "Mozilla/5.0 (iPhone; CPU iPhone OS 17_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.6 Mobile/15E148 Safari/604.1",
        "Safari",
        "iOS",
        "mobile",
    ],
    [
        "Safari on iPad",
        "Mozilla/5.0 (iPad; CPU OS 17_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.6 Mobile/15E148 Safari/604.1",
        "Safari",
        "iPadOS",
        "tablet",
    ],
    [
        "Chrome on an Android phone",
        "Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/129.0.0.0 Mobile Safari/537.36",
        "Chrome",
        "Android",
        "mobile",
    ],
    [
        "Chrome on an Android tablet",
        "Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/129.0.0.0 Safari/537.36",
        "Chrome",
        "Android",
        "tablet",
    ],
    [
        "Samsung Internet",
        "Mozilla/5.0 (Linux; Android 14; SAMSUNG SM-S918B) AppleWebKit/537.36 (KHTML, like Gecko) SamsungBrowser/25.0 Chrome/121.0.0.0 Mobile Safari/537.36",
        "Samsung Internet",
        "Android",
        "mobile",
    ],
    [
        "ChromeOS",
        "Mozilla/5.0 (X11; CrOS x86_64 14541.0.0) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/129.0.0.0 Safari/537.36",
        "Chrome",
        "ChromeOS",
        "desktop",
    ],
    [
        "Chrome on iOS",
        "Mozilla/5.0 (iPhone; CPU iPhone OS 17_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/129.0.6668.69 Mobile/15E148 Safari/604.1",
        "Chrome",
        "iOS",
        "mobile",
    ],
    [
        "Firefox on iOS",
        "Mozilla/5.0 (iPhone; CPU iPhone OS 17_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) FxiOS/130.0 Mobile/15E148 Safari/605.1.15",
        "Firefox",
        "iOS",
        "mobile",
    ],
    [
        "an unknown browser",
        "Mozilla/5.0 (Nintendo Switch; WifiWebAuthApplet) AppleWebKit/606.4 (KHTML, like Gecko) NF/6.0.1.15.4 NintendoBrowser/5.1.0.20393",
        "Other",
        "Other",
        "desktop",
    ],
];

describe("classifyUserAgent", () => {
    it.each(CASES)("recognises %s", (_, userAgent, browser, os, device) => {
        expect(classifyUserAgent(userAgent)).toEqual({ browser, os, device });
    });

    it("records nothing without a User-Agent", () => {
        expect(classifyUserAgent(undefined)).toBeNull();
        expect(classifyUserAgent("")).toBeNull();
        expect(classifyUserAgent("   ")).toBeNull();
    });

    it("records nothing for a sender that does not claim to be a browser", () => {
        // Server-side senders would otherwise all count as desktop.
        expect(classifyUserAgent("curl/8.4.0")).toBeNull();
        expect(classifyUserAgent("node")).toBeNull();
        expect(classifyUserAgent("python-requests/2.32.3")).toBeNull();
    });
});

describe("browser brands", () => {
    const brands = (first: string) =>
        `"${first}";v="129", "Chromium";v="129", "Not_A Brand";v="24"`;

    it("names a Chromium browser that sends Chrome's User-Agent", () => {
        expect(classifyUserAgent(CHROME_WINDOWS, brands("Brave"))?.browser).toBe("Brave");
        expect(classifyUserAgent(CHROME_WINDOWS, brands("Microsoft Edge"))?.browser).toBe("Edge");
        expect(classifyUserAgent(CHROME_WINDOWS, brands("Google Chrome"))?.browser).toBe("Chrome");
    });

    it("ignores Chromium and the deliberately garbled entries", () => {
        expect(
            classifyUserAgent(CHROME_WINDOWS, `"Chromium";v="129", "Not_A Brand";v="24"`)?.browser,
        ).toBe("Chrome");
    });

    it("never lets an unknown brand into the report", () => {
        expect(classifyUserAgent(CHROME_WINDOWS, `"Buy Pills";v="1"`)?.browser).toBe("Chrome");
    });

    it("falls back to the User-Agent when the header is malformed", () => {
        expect(classifyUserAgent(CHROME_WINDOWS, `"Brave;v="129`)?.browser).toBe("Chrome");
    });
});

describe("isBotUserAgent", () => {
    it.each([
        "Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)",
        "Mozilla/5.0 (compatible; bingbot/2.0; +http://www.bing.com/bingbot.htm)",
        "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) HeadlessChrome/129.0.0.0 Safari/537.36",
        "Mozilla/5.0 (compatible; Discordbot/2.0; +https://discordapp.com)",
    ])("drops %s", (userAgent) => {
        expect(isBotUserAgent(userAgent)).toBe(true);
    });

    it.each(["curl/8.4.0", "node", "python-requests/2.32.3", CHROME_WINDOWS])(
        "keeps %s",
        (userAgent) => {
            expect(isBotUserAgent(userAgent)).toBe(false);
        },
    );

    it("lets through a preview bot that does not claim to be a browser", () => {
        // It fetches a page without running its scripts, so it sends no events.
        expect(isBotUserAgent("facebookexternalhit/1.1")).toBe(false);
    });

    it("is false without a User-Agent", () => {
        expect(isBotUserAgent(undefined)).toBe(false);
    });
});
