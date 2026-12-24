<script setup>
/* Connect with us: the CTD team, by email or in a chat. The chat has a panel of the page to itself: beside the words on a
   computer, and over the whole page on a phone once it is started. salesiq.js lays the chat window over that panel. */
import { onBeforeUnmount, onMounted, ref, watch } from "vue";
import Ic from "./Ic.vue";
import SideIcon from "./SideIcon.vue";
import { account } from "../account.js";
import { CONTACT_EMAIL, pageLink } from "../config.js";
import { useSettings } from "../stores/settings.js";
import { desk, load, here, away, start, stop } from "../lib/salesiq.js";
import { t } from "../i18n.js";
const settings = useSettings(), box = ref(null), chat = ref(null), notice = ref(null);
onMounted(() => here({ page: box.value.closest(".page"), chat: chat.value, notice: notice.value }));
onBeforeUnmount(away);
/* the word is read out when the chat opens, as the window itself is not a part of this page */
const said = ref("");
watch(() => desk.seen, on => { said.value = on ? t("connOpen") : ""; });
</script>
<template>
  <div ref="box" :class="['connect', { open: desk.open }]" :data-theme-now="settings.theme">
    <div class="connwords">
      <p>{{ t("connWhat") }}</p>
      <p class="quiet">{{ t(account.user ? "connNote" : "connNoteGuest") }} <a :href="pageLink('privacy')" target="_blank" rel="noopener">{{ t("privacy") }}</a></p>
      <section class="ext"><h3><Ic n="mail" />{{ t("connMail") }}</h3><a class="mailto" :href="'mailto:' + CONTACT_EMAIL">{{ CONTACT_EMAIL }}</a></section>
    </div>
    <button type="button" class="backbtn connback" @click="stop"><Ic n="back" />{{ t("connClose") }}</button>
    <div ref="notice" class="connnotice" :style="{ height: desk.notice + 'px' }" />
    <section :class="['connchat', { seen: desk.seen }]" :aria-label="t('connChat')">
      <div ref="chat" class="connroom">
        <div v-if="!desk.seen" class="connstart">
          <SideIcon n="connect" /><h3>{{ t("connChat") }}</h3>
          <p v-if="desk.state === 'bad'" class="bad" role="alert">{{ t("connBad") }} <button type="button" class="linkbtn" @click="load">{{ t("retry") }}</button></p>
          <template v-else><p class="quiet">{{ t("connChatWhat") }}</p><button type="button" class="btn" :disabled="desk.state !== 'ready' || desk.open" @click="start(account.user)">{{ t(desk.open ? "connOpening" : desk.state === "ready" ? "connStart" : "connWait") }}</button></template>
        </div>
      </div>
    </section>
    <span class="sr" role="status">{{ said }}</span>
  </div>
</template>
