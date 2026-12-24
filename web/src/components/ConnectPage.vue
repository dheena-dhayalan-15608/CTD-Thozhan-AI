<script setup>
/* Connect with us: the CTD team, in a chat window from Zoho SalesIQ, or by email. */
import { onBeforeUnmount, onMounted } from "vue";
import Ic from "./Ic.vue";
import SideIcon from "./SideIcon.vue";
import { account } from "../account.js";
import { CONTACT_EMAIL, pageLink } from "../config.js";
import { desk, load, here, away, start } from "../lib/salesiq.js";
import { t } from "../i18n.js";
onMounted(here);
onBeforeUnmount(away);
</script>
<template>
  <p class="quiet">{{ t("connWhat") }}</p>
  <section class="ext">
    <h3><SideIcon n="connect" />{{ t("connChat") }}</h3>
    <p>{{ t("connChatWhat") }}</p>
    <p v-if="desk.state === 'bad'" class="bad" role="alert">{{ t("connBad") }} <button type="button" class="linkbtn" @click="load">{{ t("retry") }}</button></p>
    <button v-else type="button" class="btn" :disabled="desk.state !== 'ready'" @click="start(account.user)">{{ t(desk.state === "ready" ? "connStart" : "connWait") }}</button>
    <p class="quiet">{{ t(account.user ? "connNote" : "connNoteGuest") }} <a :href="pageLink('privacy')" target="_blank" rel="noopener">{{ t("privacy") }}</a></p>
  </section>
  <section class="ext">
    <h3><Ic n="mail" />{{ t("connMail") }}</h3>
    <p>{{ t("connMailWhat") }} <a class="mailto" :href="'mailto:' + CONTACT_EMAIL">{{ CONTACT_EMAIL }}</a></p>
  </section>
</template>
