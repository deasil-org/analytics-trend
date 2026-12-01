import type { HeadConfig } from "vitepress";

// The image a link to a page shows when shared, at the size the cards ask for.
export function shareImage(url: string, alt: string): HeadConfig[] {
    return [
        ["meta", { property: "og:image", content: url }],
        ["meta", { property: "og:image:width", content: "1200" }],
        ["meta", { property: "og:image:height", content: "630" }],
        ["meta", { property: "og:image:alt", content: alt }],
        ["meta", { name: "twitter:image", content: url }],
    ];
}
