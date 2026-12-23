<script setup>
/* Settings: the account, and how the site looks. Memory and Skills are in the + menu.
   Without an account, it says where the chats are kept; signing in is at the top left of the site. */
import AccountPanel from "./AccountPanel.vue";
import { account } from "../account.js";
import { useChats } from "../stores/chats.js";
import { useSettings } from "../stores/settings.js";
import { t } from "../i18n.js";
const emit = defineEmits(["removeall", "about"]);
const settings = useSettings(), chats = useChats();
</script>
<template>
  <AccountPanel v-if="account.user" @removeall="emit('removeall')" />
  <template v-else>
    <p>{{ t("onDeviceText") }}</p>
    <button type="button" class="btn quiet danger" :disabled="!chats.list.length" @click="emit('removeall')">{{ t("deleteAll") }}</button>
  </template>
  <ul class="looks">
    <li><button type="button" role="switch" :aria-checked="settings.theme === 'dark'" @click="settings.toggleTheme()"><span>{{ t("dark") }}</span><i aria-hidden="true" /></button></li>
    <li><button type="button" role="switch" :aria-checked="settings.doodles" @click="settings.toggleDoodles()"><span>{{ t("doodles") }}</span><i aria-hidden="true" /></button></li>
    <li><button type="button" :lang="settings.lang === 'ta' ? 'en' : 'ta'" @click="settings.chooseLang(settings.lang === 'ta' ? 'en' : 'ta')"><span>{{ settings.lang === "ta" ? "Use the site in English" : "தளத்தைத் தமிழில் பயன்படுத்து" }}</span></button></li>
    <li><button type="button" @click="emit('about')"><span>{{ t("about") }}</span></button></li>
  </ul>
</template>
