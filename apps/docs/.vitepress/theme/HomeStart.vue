<script setup lang="ts">
import { withBase } from "vitepress";
import { START_CARDS } from "./home-links.ts";
import { useDocsT, useLocalLink } from "../i18n/use.ts";

const t = useDocsT();
const local = useLocalLink();

// Under the docs home's hero: the three ways to
// install, then the label for the feature grid that follows in VitePress's
// own features section.
</script>

<template>
    <section class="at-home-section" aria-labelledby="at-start-title">
        <h2 id="at-start-title" class="at-home-eyebrow">{{ t("homeStartHere") }}</h2>
        <ul class="at-start-cards">
            <li v-for="card in START_CARDS" :key="card.link">
                <a class="at-start-card" :href="withBase(local(card.link))">
                    <h3>{{ t(card.title) }}</h3>
                    <p>{{ t(card.details) }}</p>
                    <span class="at-start-more">
                        {{ t("homeReadGuide") }}
                        <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true">
                            <path d="M5 12h14m-6-6 6 6-6 6" />
                        </svg>
                    </span>
                </a>
            </li>
        </ul>
    </section>
    <h2 class="at-home-section at-home-eyebrow at-features-title">{{ t("homeGuidesTitle") }}</h2>
</template>

<style scoped>
.at-start-cards {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(260px, 1fr));
    gap: 20px;
    margin: 0;
    padding: 0;
    list-style: none;
}
.at-start-card {
    display: flex;
    flex-direction: column;
    border: 1px solid var(--vp-c-divider);
    border-radius: 14px;
    padding: 24px;
    height: 100%;
    background: var(--vp-c-bg-soft);
    transition: border-color 0.2s;
}
.at-start-card:hover {
    border-color: var(--vp-c-brand-1);
}
.at-start-card:focus-visible {
    outline: 2px solid var(--vp-c-brand-1);
    outline-offset: 2px;
}
.at-start-card h3 {
    margin: 0;
    font-size: 19px;
    font-weight: 600;
    line-height: 1.35;
    color: var(--vp-c-text-1);
}
.at-start-card p {
    flex: 1;
    margin: 10px 0 20px;
    font-size: 15px;
    line-height: 1.6;
    color: var(--vp-c-text-2);
}
.at-start-more {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    font-size: 15px;
    font-weight: 600;
    color: var(--vp-c-brand-1);
}
.at-start-more svg {
    fill: none;
    stroke: currentColor;
    stroke-width: 2;
    stroke-linecap: round;
    stroke-linejoin: round;
}
/* Both classes set margin, and the eyebrow's would win, dropping the
   section's centring: at a wide window the title sat at the page's edge, not
   over the cards. The 24px below is the eyebrow's 16px plus the 8px the
   feature grid's negative margin takes back. */
.at-features-title {
    margin: 64px auto 24px;
}
</style>
