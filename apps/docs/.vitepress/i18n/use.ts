import { computed } from "vue";
import { useData } from "vitepress";
import { isLocale, localizePath } from "../../../web/app/i18n/locales.ts";
import { SITE_URL } from "../theme/site-url.ts";
import { docsT, localePrefix, type DocsKey, type DocsLocale } from "./index.ts";

// The page's language in the theme's components. Their own module, apart from
// index.ts, because only the components run in Vue; the config and the tests
// read index.ts in Node.

function usePageLocale() {
    const { lang } = useData();
    return computed<DocsLocale>(() => (isLocale(lang.value) ? lang.value : "en"));
}

/** docsT for the page being shown, following it as the reader moves between languages. */
export function useDocsT() {
    const locale = usePageLocale();
    const t = computed(() => docsT(locale.value));
    return (key: DocsKey, params?: Record<string, string | number>) => t.value(key, params);
}

/** A diagram's words (its .words.ts) in the page's language. */
export function useDiagramWords<W>(words: Record<DocsLocale, W>) {
    const locale = usePageLocale();
    return computed(() => words[locale.value]);
}

/** A docs path ("/guide/goals") in the page's language ("/fr/guide/goals"), before withBase. */
export function useLocalLink() {
    const locale = usePageLocale();
    return (path: string) => `${localePrefix(locale.value)}${path}`;
}

/** A page of the website ("/login") in the page's language, as the website addresses it. */
export function useSiteLink() {
    const locale = usePageLocale();
    return (path: string) => `${SITE_URL}${localizePath(path, locale.value)}`;
}
