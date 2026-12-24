<script setup>
/* What is saved, signing out and deleting. */
import { ref } from "vue";
import { forgetAvatar } from "../avatar.js";
import { forgetDesk } from "../lib/salesiq.js";
import { signOut } from "../account.js";
import { request } from "../api.js";
import { forgetVisit } from "../lib/visit.js";
import { useChats } from "../stores/chats.js";
import { CONTACT_EMAIL } from "../config.js";
import { t } from "../i18n.js";
defineProps({ kept: { type: Object, default: null }, closable: Boolean });
const emit = defineEmits(["removeall", "removeaccount"]);
const chats = useChats(), busy = ref(false);
async function leave() { busy.value = true; await chats.leave(); try { await request("POST", "/activity", { out: true }); } catch { /* an older Amen has no log */ } forgetVisit(); forgetAvatar(); forgetDesk(); try { await signOut(); } catch { busy.value = false; } }
</script>
<template>
  <p role="status">{{ chats.sync === "bad" ? t("syncBad") : chats.sync === "busy" || chats.waiting ? t("syncBusy") : t("syncOk") }}<span v-if="kept" class="quiet kept">{{ t("kept", { c: kept.chats, p: kept.projects, b: kept.notebook || 0, s: kept.plans || 0, n: kept.notes, a: t(kept.avatar ? "av_" + kept.avatar : "av_letter") }) }}</span></p>
  <div class="stack">
    <button v-if="chats.guestChats" type="button" class="btn" @click="chats.importGuest()">{{ t("importChats", { n: chats.guestChats }) }}</button>
    <button type="button" class="btn quiet" :disabled="busy" @click="leave">{{ t("signOut") }}</button>
    <button type="button" class="btn quiet danger" :disabled="!chats.list.length" @click="emit('removeall')">{{ t("deleteAll") }}</button>
  </div>
  <div v-if="closable" class="stack"><button type="button" class="btn quiet danger" @click="emit('removeaccount')">{{ t("accountDelete") }}</button></div>
  <p v-else class="quiet">{{ t("deleteAccount") }} <a :href="'mailto:' + CONTACT_EMAIL">{{ CONTACT_EMAIL }}</a></p>
</template>
