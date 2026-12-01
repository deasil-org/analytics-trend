import type { DocsLocale } from "../i18n/index.ts";
import { ARTICLES_URL, newestArticles, type HomeArticle } from "./home-articles.ts";

// Read once, when the docs are built. If the list cannot be had, the home
// shows no articles rather than failing the build; the next build fills it.
declare const data: Partial<Record<DocsLocale, HomeArticle[]>>;
export { data };

export default {
    async load(): Promise<Partial<Record<DocsLocale, HomeArticle[]>>> {
        try {
            const response = await fetch(ARTICLES_URL, { signal: AbortSignal.timeout(10_000) });
            if (!response.ok) throw new Error(`answered ${response.status}`);
            return newestArticles(await response.json());
        } catch (error) {
            console.warn(
                `The docs home lists no articles: ${ARTICLES_URL} ${error instanceof Error ? error.message : String(error)}`,
            );
            return {};
        }
    },
};
