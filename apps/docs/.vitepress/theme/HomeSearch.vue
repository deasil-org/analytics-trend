<script setup lang="ts">
import { onMounted, ref } from "vue";
import { withBase } from "vitepress";
import { POPULAR_PAGES } from "./home-links.ts";
import { useDocsT, useLocalLink } from "../i18n/use.ts";

const t = useDocsT();
const local = useLocalLink();

// The search panel beside the docs home's hero. The
// field is the header's own search, opened from here: VitePress's local
// search runs in the browser on the site's own index, and a second search
// would only be a second way for the two to disagree.
const key = ref("Ctrl K");
onMounted(() => {
    if (/Mac|iPhone|iPad/.test(navigator.userAgent)) key.value = "⌘ K";
});
const openSearch = () => document.querySelector<HTMLButtonElement>("#local-search button")?.click();
</script>

<template>
    <section class="at-home-search" aria-labelledby="at-home-search-title">
        <h2 id="at-home-search-title" class="at-home-search-title">{{ t("homeSearchTitle") }}</h2>
        <p class="at-home-search-text">{{ t("homeSearchText") }}</p>
        <button type="button" class="at-home-search-field" @click="openSearch">
            <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
                <circle cx="11" cy="11" r="7" />
                <path d="m20 20-4-4" />
            </svg>
            <span class="at-home-search-placeholder">{{ t("homeSearchPlaceholder") }}</span>
            <kbd class="at-home-search-key">{{ key }}</kbd>
        </button>
        <h3 class="at-home-search-label">{{ t("homePopular") }}</h3>
        <ul class="at-home-search-links">
            <li v-for="page in POPULAR_PAGES" :key="page.link">
                <a :href="withBase(local(page.link))">
                    {{ t(page.text) }}
                    <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true">
                        <path d="m9 6 6 6-6 6" />
                    </svg>
                </a>
            </li>
        </ul>
    </section>
</template>

<style scoped>
.at-home-search {
    border: 1px solid var(--vp-c-divider);
    border-radius: 14px;
    padding: 24px;
    width: 100%;
    background: var(--vp-c-bg-soft);
    text-align: left;
}
.at-home-search-title {
    margin: 0;
    font-size: 18px;
    font-weight: 600;
    line-height: 1.4;
    color: var(--vp-c-text-1);
}
.at-home-search-text {
    margin: 4px 0 20px;
    font-size: 14px;
    line-height: 1.5;
    color: var(--vp-c-text-2);
}
.at-home-search-field {
    display: flex;
    align-items: center;
    gap: 10px;
    border: 1px solid var(--at-border-strong);
    border-radius: 10px;
    padding: 0 12px 0 14px;
    width: 100%;
    height: 44px;
    background: var(--vp-c-bg);
    font-size: 15px;
    color: var(--vp-c-text-2);
    cursor: text;
    transition: border-color 0.2s;
}
.at-home-search-field:hover {
    border-color: var(--vp-c-brand-1);
}
.at-home-search-field:focus-visible {
    outline: 2px solid var(--vp-c-brand-1);
    outline-offset: 2px;
}
.at-home-search-field svg,
.at-home-search-links svg {
    flex-shrink: 0;
    fill: none;
    stroke: currentColor;
    stroke-width: 2;
    stroke-linecap: round;
    stroke-linejoin: round;
}
.at-home-search-placeholder {
    flex: 1;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
}
.at-home-search-key {
    border: 1px solid var(--vp-c-divider);
    border-radius: 6px;
    padding: 1px 6px;
    font-family: var(--vp-font-family-mono);
    font-size: 12px;
    color: var(--vp-c-text-2);
}
.at-home-search-label {
    margin: 20px 0 6px;
    border-top: 1px solid var(--vp-c-divider);
    padding-top: 16px;
    font-size: 13px;
    font-weight: 500;
    color: var(--vp-c-text-2);
}
.at-home-search-links {
    margin: 0;
    padding: 0;
    list-style: none;
}
.at-home-search-links a {
    display: flex;
    justify-content: space-between;
    align-items: center;
    border-radius: 10px;
    padding: 10px 8px;
    font-size: 15px;
    font-weight: 500;
    color: var(--vp-c-text-1);
    transition: background-color 0.2s;
}
.at-home-search-links a:hover {
    background: var(--vp-c-brand-soft);
    color: var(--at-accent-soft-text);
}
.at-home-search-links a svg {
    color: var(--vp-c-text-2);
}
</style>
