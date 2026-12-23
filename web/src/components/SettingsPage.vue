<script setup>
/* Settings on a phone: the account, and how the site looks. Memory and Skills have their own tabs there. */
import AccountPanel from "./AccountPanel.vue";
import { useSettings } from "../stores/settings.js";
import { t } from "../i18n.js";
const emit = defineEmits(["removeall", "about"]);
const settings = useSettings();
</script>
<template>
  <AccountPanel @removeall="emit('removeall')" />
  <ul class="looks">
    <li><button type="button" role="switch" :aria-checked="settings.theme === 'dark'" @click="settings.toggleTheme()"><span>{{ t("dark") }}</span><i aria-hidden="true" /></button></li>
    <li><button type="button" role="switch" :aria-checked="settings.doodles" @click="settings.toggleDoodles()"><span>{{ t("doodles") }}</span><i aria-hidden="true" /></button></li>
    <li><button type="button" :lang="settings.lang === 'ta' ? 'en' : 'ta'" @click="settings.chooseLang(settings.lang === 'ta' ? 'en' : 'ta')"><span>{{ settings.lang === "ta" ? "Use the site in English" : "தளத்தைத் தமிழில் பயன்படுத்து" }}</span></button></li>
    <li><button type="button" @click="emit('about')"><span>{{ t("about") }}</span></button></li>
  </ul>
</template>
