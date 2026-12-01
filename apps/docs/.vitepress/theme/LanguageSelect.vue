<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref } from "vue";
import { useData, withBase } from "vitepress";
import { storeLanguage } from "../../../web/app/i18n/landing.ts";
import { LOCALES, LOCALE_NAMES, isLocale, type Locale } from "../../../web/app/i18n/locales.ts";
import { languageHref } from "../i18n/index.ts";
import { useDocsT } from "../i18n/use.ts";

// The language in use, as on the website and the dashboard: the same page in each language, each
// named in its own. The choice is kept in the browser, so the landing script
// follows it on the next visit, and goes to the signed-in login through the
// website's /language, the one setting that wins. Used twice, in the bar and
// in the narrow-screen menu, so each copy names its own list.
const props = defineProps<{ id: string }>();
const { lang, page } = useData();
const t = useDocsT();
const open = ref(false);
const root = ref<HTMLElement | null>(null);
const button = ref<HTMLButtonElement | null>(null);
const current = computed<Locale>(() => (isLocale(lang.value) ? lang.value : "en"));
const href = (each: Locale) => withBase(languageHref(page.value, each));

function choose(each: Locale, event: MouseEvent) {
    storeLanguage(each);
    // The headings keep their ids in every language, so the same section is
    // there to land on.
    if (location.hash) (event.currentTarget as HTMLAnchorElement).href = href(each) + location.hash;
    fetch("/language", {
        method: "POST",
        keepalive: true,
        body: new URLSearchParams({ locale: each }),
    }).catch(() => {});
    open.value = false;
}

const links = () => [...(root.value?.querySelectorAll<HTMLAnchorElement>(".at-lang-item") ?? [])];

async function toggle() {
    open.value = !open.value;
    if (open.value) {
        await nextTick();
        links()
            .find((link) => link.getAttribute("aria-current") === "true")
            ?.focus();
    }
}

function onKeydown(event: KeyboardEvent) {
    if (!open.value) return;
    if (event.key === "Escape") {
        open.value = false;
        button.value?.focus();
        return;
    }
    if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
    event.preventDefault();
    const all = links();
    const at = all.indexOf(document.activeElement as HTMLAnchorElement);
    all[(at + (event.key === "ArrowDown" ? 1 : all.length - 1)) % all.length]?.focus();
}

function onOutside(event: MouseEvent) {
    if (open.value && !root.value?.contains(event.target as Node)) open.value = false;
}
onMounted(() => document.addEventListener("click", onOutside));
onBeforeUnmount(() => document.removeEventListener("click", onOutside));
</script>

<template>
    <span ref="root" class="at-lang" @keydown="onKeydown">
        <button
            ref="button"
            type="button"
            class="at-lang-button"
            :aria-expanded="open ? 'true' : 'false'"
            :aria-controls="props.id"
            @click="toggle"
        >
            <svg class="at-lang-icon" viewBox="0 0 24 24" width="16" height="16" aria-hidden="true">
                <circle cx="12" cy="12" r="9" />
                <path
                    d="M3 12h18M12 3c2.5 2.6 3.8 5.6 3.8 9s-1.3 6.4-3.8 9c-2.5-2.6-3.8-5.6-3.8-9S9.5 5.6 12 3Z"
                />
            </svg>
            <span class="visually-hidden">{{
                t("languageLabel", { name: LOCALE_NAMES[current] })
            }}</span>
            <span aria-hidden="true">{{ current.toUpperCase() }}</span>
            <svg
                class="at-lang-chevron"
                viewBox="0 0 24 24"
                width="14"
                height="14"
                aria-hidden="true"
            >
                <path d="m6 9 6 6 6-6" />
            </svg>
        </button>
        <ul v-show="open" :id="props.id" class="at-lang-menu" :aria-label="t('changeLanguage')">
            <li v-for="each in LOCALES" :key="each">
                <a
                    class="at-lang-item"
                    :href="href(each)"
                    :hreflang="each"
                    :lang="each"
                    :aria-current="each === current ? 'true' : undefined"
                    target="_self"
                    @click="choose(each, $event)"
                >
                    {{ LOCALE_NAMES[each] }}
                    <svg
                        v-if="each === current"
                        class="at-lang-check"
                        viewBox="0 0 24 24"
                        width="14"
                        height="14"
                        aria-hidden="true"
                    >
                        <path d="m5 12 5 5 9-10" />
                    </svg>
                </a>
            </li>
        </ul>
    </span>
</template>

<style scoped>
.at-lang {
    position: relative;
    display: inline-flex;
}
.at-lang-button {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    border-radius: 10px;
    padding: 0 8px;
    height: 36px;
    font-size: 14px;
    font-weight: 500;
    color: var(--vp-c-text-2);
}
.at-lang-button:hover,
.at-lang-button[aria-expanded="true"] {
    color: var(--vp-c-text-1);
}
.at-lang-button:focus-visible,
.at-lang-item:focus-visible {
    outline: 2px solid var(--vp-c-brand-1);
    outline-offset: 2px;
}
.at-lang-icon,
.at-lang-chevron,
.at-lang-check {
    fill: none;
    stroke: currentColor;
    stroke-width: 1.75;
    stroke-linecap: round;
    stroke-linejoin: round;
}
.at-lang-menu {
    position: absolute;
    top: calc(100% + 6px);
    right: 0;
    z-index: 20;
    min-width: 168px;
    margin: 0;
    border: 1px solid var(--vp-c-divider);
    border-radius: 12px;
    padding: 6px;
    list-style: none;
    background: var(--vp-c-bg-elv);
    box-shadow: var(--at-shadow-raised);
}
.at-lang-item {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    border-radius: 8px;
    padding: 8px 10px;
    font-size: 14px;
    font-weight: 500;
    color: var(--vp-c-text-1);
    text-decoration: none;
}
.at-lang-item:hover {
    background: var(--vp-c-default-soft);
}
.at-lang-item[aria-current="true"] {
    color: var(--vp-c-brand-1);
}
</style>
