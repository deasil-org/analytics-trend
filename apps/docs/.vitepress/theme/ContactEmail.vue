<script setup lang="ts">
// The website's contact address in the docs' footer, shown as the website
// shows it (apps/web/app/components/contact-email.tsx):
// the website's three images inside a span, so a bot reading the HTML finds
// no address and no mailto. The address is put together in the browser only
// when someone asks for it, and the spoken name is set once the page has loaded.
import { computed, onMounted, ref } from "vue";
import { useDocsT } from "../i18n/use.ts";
import { SITE_URL } from "./site-url.ts";

const PARTS = ["info", "analyticstrend", "com"] as const;
const t = useDocsT();
// The address is put together only once the page runs, as on the website.
const mounted = ref(false);
onMounted(() => {
    mounted.value = true;
});
const label = computed(() =>
    mounted.value
        ? t("emailAddress", { user: PARTS[0], domain: `${PARTS[1]}.${PARTS[2]}` })
        : t("emailUs"),
);
function send() {
    window.location.href = `${"mail"}to:${PARTS[0]}@${PARTS[1]}.${PARTS[2]}`;
}
</script>

<template>
    <span
        class="at-contact"
        role="button"
        tabindex="0"
        :aria-label="label"
        @click="send"
        @keydown.enter.prevent="send"
        @keydown.space.prevent="send"
    >
        <img :src="`${SITE_URL}/contact/info.png`" alt="" width="29" height="22" />
        <img :src="`${SITE_URL}/contact/at.png`" alt="" width="15" height="22" />
        <img :src="`${SITE_URL}/contact/domain.png`" alt="" width="147" height="22" />
    </span>
</template>

<style scoped>
/* A link in running text: the underline in the brand colour says it can be
   followed. The images are drawn in the light theme's text colour; the dark
   theme inverts them, turning the hue back so the text stays a near-white. */
.at-contact {
    display: inline-flex;
    align-items: center;
    vertical-align: middle;
    padding-bottom: 1px;
    border-bottom: 1px solid var(--vp-c-brand-1);
    cursor: pointer;
}
.at-contact:focus-visible {
    outline: 2px solid var(--vp-c-brand-1);
    outline-offset: 2px;
}
.at-contact img {
    display: block;
    height: 17px;
    width: auto;
}
</style>

<style>
/* Unscoped: the theme sets .dark on the root, outside this component. */
.dark .at-contact img {
    filter: invert(1) hue-rotate(180deg);
}
</style>
