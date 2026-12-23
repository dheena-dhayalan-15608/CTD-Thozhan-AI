<script setup>
/* What is saved, signing out and deleting. */
import { ref } from "vue";
import { signOut } from "../account.js";
import { useChats } from "../stores/chats.js";
import { CONTACT_EMAIL } from "../config.js";
import { t } from "../i18n.js";
const emit = defineEmits(["removeall"]);
const chats = useChats(), busy = ref(false);
async function leave() { busy.value = true; await chats.leave(); try { await signOut(); } catch { busy.value = false; } }
</script>
<template>
  <p role="status">{{ chats.sync === "bad" ? t("syncBad") : chats.sync === "busy" ? t("syncBusy") : t("syncOk") }}</p>
  <div class="stack">
    <button v-if="chats.guestChats" type="button" class="btn" @click="chats.importGuest()">{{ t("importChats", { n: chats.guestChats }) }}</button>
    <button type="button" class="btn quiet" :disabled="busy" @click="leave">{{ t("signOut") }}</button>
    <button type="button" class="btn quiet danger" :disabled="!chats.list.length" @click="emit('removeall')">{{ t("deleteAll") }}</button>
  </div>
  <p class="quiet">{{ t("deleteAccount") }} <a :href="'mailto:' + CONTACT_EMAIL">{{ CONTACT_EMAIL }}</a></p>
</template>
