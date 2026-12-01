<script setup lang="ts">
// The docs' footer, on every page. VitePress's
// own footer is hidden on any page with a sidebar, which is nearly every page
// here, so this one fills the layout's last slot instead.
import ContactEmail from "./ContactEmail.vue";
import { computed } from "vue";
import { around, SLOT } from "../i18n/index.ts";
import { useDocsT, useSiteLink } from "../i18n/use.ts";

const year = new Date().getFullYear();
const t = useDocsT();
const site = useSiteLink();
// Each sentence around its link, where the language puts it.
const owned = computed(() => around(t("footerOwnedBy", { deasil: SLOT })));
const write = computed(() => around(t("footerWriteTo", { email: SLOT })));
const geolocation = computed(() => around(t("footerGeolocation", { dbip: SLOT })));
</script>

<template>
    <footer class="at-footer">
        <div class="at-footer-inner">
            <p class="at-footer-notes">
                <span>{{ owned[0] }}<a href="https://deasil.dev">Deasil</a>{{ owned[1] }}</span>
                <span>{{ t("footerClaims") }}</span>
                <!-- Required by the CC BY 4.0 licence on the country database the
             collector reads. If that source ever changes, this changes with
             it: see apps/api/scripts/fetch-geoip.mjs. -->
                <span>{{ write[0] }}<ContactEmail />{{ write[1] }}</span>
                <span
                    >{{ geolocation[0] }}<a href="https://db-ip.com">DB-IP</a
                    >{{ geolocation[1] }}</span
                >
                <span>© {{ year }} Deasil</span>
            </p>
            <nav class="at-footer-links" :aria-label="t('legal')">
                <a :href="site('/terms')" target="_self">{{ t("terms") }}</a>
                <a :href="site('/privacy')" target="_self">{{ t("privacy") }}</a>
            </nav>
        </div>
    </footer>
</template>

<style scoped>
.at-footer {
    position: relative;
    border-top: 1px solid var(--vp-c-divider);
    background: var(--vp-c-bg);
}
/* Above the fixed sidebar, which otherwise runs on over the footer at the end
   of a long page. Only where the sidebar is fixed beside the page: below that
   it is a drawer, and the drawer has to cover the footer. */
@media (min-width: 960px) {
    .at-footer {
        z-index: 26;
    }
}
.at-footer-inner {
    display: flex;
    flex-wrap: wrap;
    justify-content: space-between;
    align-items: center;
    gap: 8px 24px;
    margin: 0 auto;
    padding: 24px;
    max-width: var(--vp-layout-max-width);
    font-size: 13px;
    line-height: 1.6;
    color: var(--vp-c-text-2);
}
@media (min-width: 768px) {
    .at-footer-inner {
        padding: 24px 32px;
    }
}
.at-footer-notes {
    display: flex;
    flex-wrap: wrap;
    gap: 0 12px;
    margin: 0;
}
.at-footer-notes span:not(:last-child)::after {
    margin-left: 12px;
    content: "·";
}
.at-footer a {
    color: var(--vp-c-text-2);
    transition: color 0.2s;
}
.at-footer-notes a {
    text-decoration: underline;
    text-underline-offset: 2px;
}
.at-footer a:hover {
    color: var(--vp-c-brand-1);
}
.at-footer-links {
    display: flex;
    gap: 16px;
}
</style>
