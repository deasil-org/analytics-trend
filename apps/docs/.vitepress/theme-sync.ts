import { THEME_STORAGE_KEY } from "../../web/app/lib/theme.ts";

// The docs share the website's origin, so they can share its light or dark
// choice. config.ts points VitePress's toggle at the
// website's key, but VitePress's own pre-paint script always reads
// "vitepress-theme-appearance". This runs before it and copies the choice
// there, so a page opens in the right theme with no flash. Anything other
// than light or dark means the system setting, as it does on the website.
//
// An inline script, hashed into each page's meta policy like VitePress's own
// (csp.ts). The try/catch matters: reading storage throws outright where site
// data is blocked, and an exception in the head would take the page with it.
export const SYNC_THEME_SCRIPT = `try {
  var t = localStorage.getItem(${JSON.stringify(THEME_STORAGE_KEY)});
  localStorage.setItem("vitepress-theme-appearance", t === "dark" || t === "light" ? t : "auto");
} catch (e) {}`;
