import type { HeadConfig } from "vitepress";

// Plus Jakarta Sans's Latin files, which every page sets its text in, asked
// for with the stylesheet rather than once the first text is laid out. On most
// connections they are then there before the first paint, and the page is not
// redrawn in them as it loads (web/app/styles/font-fallbacks.css covers the
// rest). The bundle's own copies, so nothing is fetched from anywhere else;
// anonymous, as the stylesheet's own request is, or each would be fetched
// twice.
const INTERFACE_FACE = /\/plus-jakarta-sans-latin-\d00-normal\.[\w-]+\.woff2$/;

export function fontPreloads(assets: string[]): HeadConfig[] {
    return assets
        .filter((asset) => INTERFACE_FACE.test(asset))
        .map((href) => [
            "link",
            { rel: "preload", href, as: "font", type: "font/woff2", crossorigin: "" },
        ]);
}
