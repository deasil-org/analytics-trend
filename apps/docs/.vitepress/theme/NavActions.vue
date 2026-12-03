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
        <!-- The open source repository, by its mark; the name is the link's own. -->
        <a
            class="at-nav-source"
            href="https://github.com/deasil-org/analytics-trend"
            target="_blank"
            rel="noopener"
            :aria-label="t('sourceCode')"
            :title="t('sourceCode')"
        >
            <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" focusable="false">
                <path
                    fill="currentColor"
                    d="M12 .3a12 12 0 0 0-3.8 23.4c.6.1.8-.3.8-.6v-2c-3.3.7-4-1.6-4-1.6-.6-1.4-1.4-1.8-1.4-1.8-1-.7.1-.7.1-.7 1.2.1 1.8 1.2 1.8 1.2 1 1.8 2.8 1.3 3.5 1 0-.8.4-1.3.7-1.6-2.7-.3-5.5-1.3-5.5-6 0-1.2.5-2.3 1.3-3.1-.2-.4-.6-1.6 0-3.2 0 0 1-.3 3.3 1.2a11.5 11.5 0 0 1 6 0C17.3 4.6 18.3 5 18.3 5c.6 1.6.2 2.8.1 3.2.8.8 1.3 1.9 1.3 3.1 0 4.6-2.8 5.6-5.5 5.9.5.4.9 1.1.9 2.2v3.3c0 .3.2.7.8.6A12 12 0 0 0 12 .3"
                />
            </svg>
        </a>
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

.at-nav-source {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    border-radius: 10px;
    width: 40px;
    height: 40px;
    color: var(--vp-c-text-2);
    transition:
        background-color 0.2s,
        color 0.2s;
}
.at-nav-source:hover {
    background: var(--vp-c-brand-soft);
    color: var(--vp-c-text-1);
}
.at-nav-source:focus-visible {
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
