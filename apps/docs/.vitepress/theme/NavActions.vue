<script setup lang="ts">
import LanguageSelect from "./LanguageSelect.vue";
import { useDocsT, useSiteLink } from "../i18n/use.ts";

// The end of the docs header: the language
// selector, then a quiet way back into the dashboard and the one primary
// action. Each link has a target so VitePress's router, which takes every
// same-origin link without one as a docs page, leaves it to the browser.
// Used twice, in the bar and in the narrow-screen menu, so each copy
// names its own note for the language selector.
defineProps<{ screen?: boolean }>();
const t = useDocsT();
const site = useSiteLink();
</script>

<template>
    <div class="at-nav-actions" :class="{ 'is-screen': screen }">
        <LanguageSelect :id="screen ? 'at-lang-menu-screen' : 'at-lang-menu'" />
        <a class="at-nav-signin" :href="site('/login')" target="_self">{{ t("signIn") }}</a>
        <a class="at-nav-signup" :href="site('/signup')" target="_self">{{ t("getStarted") }}</a>
    </div>
</template>

<style scoped>
.at-nav-actions {
    display: flex;
    align-items: center;
    gap: 4px;
}
.at-nav-signin,
.at-nav-signup {
    display: inline-flex;
    align-items: center;
    border-radius: 10px;
    padding: 0 12px;
    height: 40px;
    font-size: 14px;
    font-weight: 600;
    white-space: nowrap;
    transition:
        background-color 0.2s,
        color 0.2s;
}
.at-nav-signin {
    color: var(--vp-c-text-1);
}
.at-nav-signin:hover {
    background: var(--vp-c-brand-soft);
}
.at-nav-signup {
    background: var(--vp-c-brand-1);
    color: var(--at-accent-text);
}
.at-nav-signup:hover {
    background: var(--vp-c-brand-2);
}
.at-nav-signin:focus-visible,
.at-nav-signup:focus-visible {
    outline: 2px solid var(--vp-c-brand-1);
    outline-offset: 2px;
}

/* In the narrow-screen menu: under VitePress's own items, the two links side
   by side at full width. */
.at-nav-actions.is-screen {
    flex-wrap: wrap;
    margin-top: 24px;
    border-top: 1px solid var(--vp-c-divider);
    padding-top: 24px;
}
.is-screen .at-lang {
    flex-basis: 100%;
}
.is-screen .at-nav-signin,
.is-screen .at-nav-signup {
    flex: 1;
    justify-content: center;
}
.is-screen .at-nav-signin {
    border: 1px solid var(--vp-c-divider);
}
</style>
