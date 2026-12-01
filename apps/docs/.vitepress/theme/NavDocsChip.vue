<script setup lang="ts">
import { useDocsT } from "../i18n/use.ts";

const t = useDocsT();
</script>

<!-- Beside the logo, so a reader who came from the website knows they are in
     the docs. Inside the title link, so it is
     part of the link's name: "AnalyticsTrend Docs". -->
<template>
    <span class="at-docs-chip">{{ t("docsChip") }}</span>
</template>

<style scoped>
.at-docs-chip {
    margin-left: 12px;
    border: 1px solid var(--vp-c-divider);
    border-radius: 10px;
    padding: 2px 10px;
    background: var(--vp-c-bg-soft);
    font-size: 13px;
    font-weight: 500;
    line-height: 20px;
    color: var(--vp-c-text-2);
}
</style>
