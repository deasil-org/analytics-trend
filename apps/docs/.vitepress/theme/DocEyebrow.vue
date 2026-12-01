<script setup lang="ts">
import { computed } from "vue";
import { useData, type DefaultTheme } from "vitepress";
import { eyebrowFor } from "./eyebrow.ts";
import { localePrefix, type DocsLocale } from "../i18n/index.ts";

// Above a page's heading: a guide or
// reference page names its sidebar section, so a reader who arrived from a
// search knows where they are.
const { page, theme, lang } = useData();
// The page's own language's guides' sidebar names its section.
const eyebrow = computed(() => {
    const locale = lang.value as DocsLocale;
    const sidebar =
        (theme.value.sidebar as Record<string, DefaultTheme.SidebarItem[]>)[
            `${localePrefix(locale)}/`
        ] ?? [];
    return eyebrowFor(page.value.relativePath, sidebar, locale);
});
</script>

<template>
    <p v-if="eyebrow" class="at-doc-eyebrow">{{ eyebrow.text }}</p>
</template>
