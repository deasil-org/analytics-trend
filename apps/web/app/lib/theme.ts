export type Theme = "light" | "dark" | "system";

// Shared with the docs, which live on the same origin and follow the same
// choice (apps/docs/.vitepress/theme-sync.ts).
export const THEME_STORAGE_KEY = "analyticstrend.theme";

// Inlined into the document head and run synchronously before first paint.
// Kept as a string rather than a bundled module because it has to execute
// before any bundle loads: an SSR page that renders light and then snaps to
// dark is the flash this exists to prevent, and here is the only place it can
// be avoided. The try/catch is not optional — reading localStorage throws
// outright in a blocked third-party frame, and an exception in the head would
// take the page with it.
export const THEME_SCRIPT = `
try {
  var t = localStorage.getItem(${JSON.stringify(THEME_STORAGE_KEY)});
  if (t === "dark" || t === "light") document.documentElement.setAttribute("data-theme", t);
} catch (e) {}
`;

export function readStoredTheme(): Theme {
    try {
        const stored = localStorage.getItem(THEME_STORAGE_KEY);
        return stored === "dark" || stored === "light" ? stored : "system";
    } catch {
        // Storage can be unreadable entirely: private browsing, a blocked frame.
        // System is the right answer there, and a theme preference is never worth
        // an exception.
        return "system";
    }
}

export function storeTheme(theme: Theme): void {
    try {
        if (theme === "system") localStorage.removeItem(THEME_STORAGE_KEY);
        else localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
        // The preference will not survive a reload, but the page must still
        // respond to the click that was just made.
    }

    // Applied regardless of whether storage worked, so the current page always
    // reflects the choice.
    if (theme === "system") document.documentElement.removeAttribute("data-theme");
    else document.documentElement.setAttribute("data-theme", theme);
}
