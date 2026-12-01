import { beforeEach, describe, expect, it } from "vitest";
import { readStoredTheme, storeTheme, THEME_SCRIPT } from "./theme.ts";

beforeEach(() => {
    localStorage.clear();
    document.documentElement.removeAttribute("data-theme");
});

describe("theme persistence", () => {
    it("defaults to system for someone who has never chosen", () => {
        expect(readStoredTheme()).toBe("system");
    });

    it("round-trips an explicit choice", () => {
        storeTheme("dark");

        expect(readStoredTheme()).toBe("dark");
        expect(document.documentElement.getAttribute("data-theme")).toBe("dark");
    });

    it("removes the attribute for system so the media query applies", () => {
        storeTheme("dark");
        storeTheme("system");

        expect(document.documentElement.hasAttribute("data-theme")).toBe(false);
    });

    it("treats a corrupt stored value as system rather than trusting it", () => {
        localStorage.setItem("analyticstrend.theme", "neon");

        expect(readStoredTheme()).toBe("system");
    });

    it("still applies the choice when storage refuses the write", () => {
        const original = Object.getOwnPropertyDescriptor(Storage.prototype, "setItem");
        Storage.prototype.setItem = () => {
            throw new Error("QuotaExceededError");
        };

        // The preference will not survive a reload, but the click still has to do
        // something. Silently ignoring it would look like a broken button.
        expect(() => storeTheme("dark")).not.toThrow();
        expect(document.documentElement.getAttribute("data-theme")).toBe("dark");

        if (original) Object.defineProperty(Storage.prototype, "setItem", original);
    });

    it("survives storage that throws on read", () => {
        const original = Object.getOwnPropertyDescriptor(Storage.prototype, "getItem");
        Storage.prototype.getItem = () => {
            throw new Error("SecurityError");
        };

        expect(readStoredTheme()).toBe("system");

        if (original) Object.defineProperty(Storage.prototype, "getItem", original);
    });
});

describe("THEME_SCRIPT", () => {
    it("applies a stored choice before anything renders", () => {
        localStorage.setItem("analyticstrend.theme", "dark");

        new Function(THEME_SCRIPT)();

        // Running this after first paint is the classic dark-mode flash: an SSR
        // page renders light, then snaps. It has to happen in the head.
        expect(document.documentElement.getAttribute("data-theme")).toBe("dark");
    });

    it("leaves the attribute alone for system mode", () => {
        new Function(THEME_SCRIPT)();

        expect(document.documentElement.hasAttribute("data-theme")).toBe(false);
    });

    it("does not throw when storage is unavailable", () => {
        const original = Object.getOwnPropertyDescriptor(Storage.prototype, "getItem");
        Storage.prototype.getItem = () => {
            throw new Error("SecurityError");
        };

        // An exception in the head script takes the whole page down with it.
        expect(() => new Function(THEME_SCRIPT)()).not.toThrow();

        if (original) Object.defineProperty(Storage.prototype, "getItem", original);
    });
});
