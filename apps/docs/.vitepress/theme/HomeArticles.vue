<script setup lang="ts">
import { computed } from "vue";
import { useData, withBase } from "vitepress";
import type { DocsLocale } from "../i18n/index.ts";
import { useDocsT, useLocalLink } from "../i18n/use.ts";
import { data as articles } from "./home-articles.data.ts";

// The newest three articles at the foot of the docs home, as the articles' own build lists them (home-articles.ts).
// Their pages are that build's: a target leaves each link to the browser rather than this build's router.
const t = useDocsT();
const local = useLocalLink();
const { lang } = useData();
const newest = computed(() => articles[lang.value as DocsLocale] ?? []);
</script>

<template>
    <section v-if="newest.length" class="at-home-section" aria-labelledby="at-home-articles-title">
        <div class="at-home-articles">
            <div class="at-home-articles-head">
                <h2 id="at-home-articles-title" class="at-home-eyebrow">
                    {{ t("homeFromArticles") }}
                </h2>
                <a
                    class="at-home-articles-all"
                    :href="withBase(local('/articles/'))"
                    target="_self"
                >
                    {{ t("allArticles") }}
                    <svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true">
                        <path d="M5 12h14m-6-6 6 6-6 6" />
                    </svg>
                </a>
            </div>
            <ul>
                <li v-for="article in newest" :key="article.slug">
                    <a :href="withBase(local(`/articles/${article.slug}`))" target="_self">{{
                        article.title
                    }}</a>
                    <p>{{ article.description }}</p>
                </li>
            </ul>
        </div>
    </section>
</template>

<style scoped>
.at-home-articles {
    border: 1px solid var(--vp-c-divider);
    border-radius: 14px;
    padding: 24px;
    background: var(--vp-c-bg-soft);
}
.at-home-articles-head {
    display: flex;
    justify-content: space-between;
    align-items: baseline;
    gap: 16px;
}
.at-home-articles-head .at-home-eyebrow {
    margin: 0;
}
.at-home-articles-all {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    font-size: 14px;
    font-weight: 600;
    color: var(--vp-c-brand-1);
}
.at-home-articles-all svg {
    fill: none;
    stroke: currentColor;
    stroke-width: 2;
    stroke-linecap: round;
    stroke-linejoin: round;
}
.at-home-articles ul {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(240px, 1fr));
    gap: 20px 32px;
    margin: 20px 0 0;
    padding: 0;
    list-style: none;
}
.at-home-articles li a {
    font-size: 16px;
    font-weight: 600;
    line-height: 1.4;
    color: var(--vp-c-text-1);
    transition: color 0.2s;
}
.at-home-articles li a:hover {
    color: var(--vp-c-brand-1);
}
.at-home-articles li p {
    display: -webkit-box;
    margin: 6px 0 0;
    overflow: hidden;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 2;
    font-size: 14px;
    line-height: 1.55;
    color: var(--vp-c-text-2);
}
</style>
