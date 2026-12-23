<script setup>
/* Settings: the profile, Memory and Skills (each a page of its own, also in the + menu), how the site looks, then signing
   out and deleting. Agents, connectors and plugins get a row here when they are built. Without an account, it says where
   the chats are kept; signing in is at the top left of the site. */
import { onMounted, ref } from "vue";
import AccountPanel from "./AccountPanel.vue";
import ProfilePanel from "./ProfilePanel.vue";
import SideIcon from "./SideIcon.vue";
import Ic from "./Ic.vue";
import { account } from "../account.js";
import { request } from "../api.js";
import { useChats } from "../stores/chats.js";
import { useSettings } from "../stores/settings.js";
import { t } from "../i18n.js";
defineProps({ can: { type: Object, default: null } });
const emit = defineEmits(["removeall", "removeaccount", "about", "page"]);
const settings = useSettings(), chats = useChats(), owner = ref(false), kept = ref(null);
/* counted from the Data Store itself, so a learner can see that their things have arrived */
async function count() { if (account.user) try { kept.value = await request("GET", "/saved"); } catch { kept.value = null; } }
onMounted(async () => { await chats.flush(); count(); });

/* only for the words on the Skills row: the server checks again before anything is changed */
onMounted(async () => { if (account.user) try { owner.value = !!(await request("GET", "/skills")).owner; } catch { /* the row then says what it says to every learner */ } });
</script>
<template>
  <template v-if="account.user">
    <ProfilePanel :editable="!!can?.profile" :pictures="!!can?.avatars" @saved="count" />
    <ul v-if="can?.memory || can?.skills" class="looks">
      <li v-if="can?.memory"><button type="button" class="into" @click="emit('page', 'memory')"><SideIcon n="memory" /><span><b>{{ t("memory") }}</b><small>{{ t("memoryRow") }}</small></span><Ic n="chevron" /></button></li>
      <li v-if="can?.skills"><button type="button" class="into" @click="emit('page', 'skills')"><SideIcon n="skill" /><span><b>{{ t("skills") }}</b><small>{{ t(owner ? "skillsRowOwner" : "skillsRow") }}</small></span><Ic n="chevron" /></button></li>
    </ul>
  </template>
  <ul class="looks">
    <li><button type="button" role="switch" :aria-checked="settings.theme === 'dark'" @click="settings.toggleTheme()"><span>{{ t("dark") }}</span><i aria-hidden="true" /></button></li>
    <li><button type="button" role="switch" :aria-checked="settings.doodles" @click="settings.toggleDoodles()"><span>{{ t("doodles") }}</span><i aria-hidden="true" /></button></li>
    <li><button type="button" :lang="settings.lang === 'ta' ? 'en' : 'ta'" @click="settings.chooseLang(settings.lang === 'ta' ? 'en' : 'ta')"><span>{{ settings.lang === "ta" ? "Use the site in English" : "தளத்தைத் தமிழில் பயன்படுத்து" }}</span></button></li>
    <li><button type="button" @click="emit('about')"><span>{{ t("about") }}</span></button></li>
  </ul>
  <AccountPanel v-if="account.user" :kept="kept" :closable="!!can?.close" @removeall="emit('removeall')" @removeaccount="emit('removeaccount')" />
  <template v-else>
    <p>{{ t("onDeviceText") }}</p>
    <button type="button" class="btn quiet danger" :disabled="!chats.list.length" @click="emit('removeall')">{{ t("deleteAll") }}</button>
  </template>
</template>
