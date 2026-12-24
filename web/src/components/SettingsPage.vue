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
import { pageLink } from "../config.js";
import { useChats } from "../stores/chats.js";
import { useSettings } from "../stores/settings.js";
import { useNotebook } from "../stores/notebook.js";
import { usePlanner } from "../stores/planner.js";
import { useProgress } from "../stores/progress.js";
import { t } from "../i18n.js";
/* the log is a page of its own, for everyone who is signed in */
defineProps({ can: { type: Object, default: null } });
const emit = defineEmits(["removeall", "removeaccount", "under18", "page"]);
const settings = useSettings(), chats = useChats(), notebook = useNotebook(), planner = usePlanner(), progress = useProgress(), owner = ref(false), kept = ref(null);
/* counted from the Data Store itself, so a learner can see that their things have arrived */
async function count() { if (account.user) try { kept.value = await request("GET", "/saved"); } catch { kept.value = null; } }
onMounted(async () => { await Promise.all([chats.flush(), notebook.flush(), planner.flush(), progress.flush()]); count(); });

/* only for the words on the Skills row: the server checks again before anything is changed */
onMounted(async () => { if (account.user) try { owner.value = !!(await request("GET", "/skills")).owner; } catch { /* the row then says what it says to every learner */ } });
</script>
<template>
  <template v-if="account.user">
    <ProfilePanel :editable="!!can?.profile" :pictures="!!can?.avatars" @saved="count" />
    <ul v-if="can?.memory || can?.skills || can?.voice || can?.activity" class="looks">
      <li v-if="can?.memory"><button type="button" class="into" @click="emit('page', 'memory')"><SideIcon n="memory" /><span><b>{{ t("memory") }}</b><small>{{ t("memoryRow") }}</small></span><Ic n="chevron" /></button></li>
      <li v-if="can?.voice" class="choose"><Ic n="mic" /><span id="voice-row"><b>{{ t("voiceType") }}</b><small>{{ t("voiceRow") }}</small></span>
        <span class="speaks" role="radiogroup" aria-labelledby="voice-row"><button v-for="[l, name] in [['en', 'English'], ['ta', 'தமிழ்']]" :key="l" type="button" role="radio" :lang="l" :aria-checked="settings.voiceLang === l" @click="settings.setVoiceLang(l)">{{ name }}</button></span></li>
      <li v-if="can?.skills"><button type="button" class="into" @click="emit('page', 'skills')"><SideIcon n="skill" /><span><b>{{ t("skills") }}</b><small>{{ t(owner ? "skillsRowOwner" : "skillsRow") }}</small></span><Ic n="chevron" /></button></li>
      <li v-if="can?.activity"><button type="button" class="into" @click="emit('page', 'activity')"><SideIcon n="activity" /><span><b>{{ t("activity") }}</b><small>{{ t("activityRow") }}</small></span><Ic n="chevron" /></button></li>
    </ul>
  </template>
  <ul class="looks">
    <li><button type="button" role="switch" :aria-checked="settings.theme === 'dark'" @click="settings.toggleTheme()"><span>{{ t("dark") }}</span><i aria-hidden="true" /></button></li>
    <li><button type="button" role="switch" :aria-checked="settings.doodles" @click="settings.toggleDoodles()"><span>{{ t("doodles") }}</span><i aria-hidden="true" /></button></li>
    <li><button type="button" :lang="settings.lang === 'ta' ? 'en' : 'ta'" @click="settings.chooseLang(settings.lang === 'ta' ? 'en' : 'ta')"><span>{{ settings.lang === "ta" ? "Use the site in English" : "தளத்தைத் தமிழில் பயன்படுத்து" }}</span></button></li>
  </ul>
  <AccountPanel v-if="account.user" :kept="kept" :closable="!!can?.close" @removeall="emit('removeall')" @removeaccount="emit('removeaccount')" />
  <template v-else>
    <p>{{ t("onDeviceText") }}</p>
    <button type="button" class="btn quiet danger" :disabled="!chats.list.length" @click="emit('removeall')">{{ t("deleteAll") }}</button>
  </template>
  <div class="quiet setfoot">
    <p v-if="settings.age === 'adult'">{{ t("ageIsAdult") }} <button type="button" class="linkbtn" @click="emit('under18')">{{ t("ageSwitch") }}</button></p><p v-else>{{ t("ageIsMinor") }}</p>
    <p><a :href="pageLink('safe-use')" target="_blank">{{ t("safeUse") }}</a> · <a :href="pageLink('privacy')" target="_blank">{{ t("privacy") }}</a></p>
  </div>
</template>
