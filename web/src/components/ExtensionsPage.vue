<script setup>
/* Extensions: other tools a learner can use with this site. A calendar follows the study plan through a private address;
   a public GitHub file is read by the browser. Neither needs a password of theirs. */
import { onMounted, ref, computed } from "vue";
import Ic from "./Ic.vue";
import SideIcon from "./SideIcon.vue";
import { request } from "../api.js";
import { API_BASE } from "../config.js";
import { fromGithub } from "../lib/github.js";
import { t } from "../i18n.js";
const emit = defineEmits(["attach"]);
const key = ref(null), busy = ref(false), failed = ref(false), copied = ref(false), sure = ref("");
const link = computed(() => (key.value ? new URL(API_BASE + "/calendar/" + key.value + ".ics", location.href).href : ""));
const webcal = computed(() => link.value.replace(/^https?:/, "webcal:"));
const google = computed(() => "https://calendar.google.com/calendar/render?cid=" + encodeURIComponent(webcal.value));
async function ask(method) {
  busy.value = true; failed.value = false; sure.value = "";
  try { key.value = (await request(method, "/calendar", method === "POST" ? { age: "adult", tz: Intl.DateTimeFormat().resolvedOptions().timeZone } : undefined)).key || ""; } catch { failed.value = true; }
  busy.value = false;
}
onMounted(() => ask("GET"));
async function copy() { try { await navigator.clipboard.writeText(link.value); copied.value = true; setTimeout(() => { copied.value = false; }, 1600); } catch { /* the address can be selected by hand */ } }

const where = ref(""), reading = ref(false), trouble = ref("");
async function open() {
  if (!where.value.trim() || reading.value) return;
  reading.value = true; trouble.value = "";
  try { emit("attach", await fromGithub(where.value)); } catch (e) { trouble.value = t("e_" + (e.code || "gh_offline")); }
  reading.value = false;
}
</script>
<template>
  <p class="quiet">{{ t("extWhat") }}</p>
  <section class="ext">
    <h3><SideIcon n="planner" />{{ t("extCal") }} <span v-if="key" class="ison">{{ t("extOn") }}</span></h3>
    <p>{{ t("extCalWhat") }}</p>
    <p v-if="failed" class="bad" role="alert">{{ t("extFailed") }} <button type="button" class="linkbtn" @click="ask('GET')">{{ t("retry") }}</button></p>
    <button v-if="key === ''" type="button" class="btn" :disabled="busy" @click="ask('POST')">{{ t("extCalOn") }}</button>
    <template v-if="key">
      <div class="extbtns"><a class="btn" :href="google" target="_blank" rel="noopener noreferrer">{{ t("extGoogle") }}</a><a class="btn quiet" :href="webcal">{{ t("extApple") }}</a><button type="button" class="btn quiet" @click="copy"><Ic :n="copied ? 'check' : 'copy'" />{{ t(copied ? "copied" : "extCopy") }}</button></div>
      <input class="extlink" readonly :value="link" :aria-label="t('extLink')" @focus="$event.target.select()">
      <p class="quiet">{{ t("extCalNote") }}</p>
      <div v-if="!sure" class="extbtns"><button type="button" class="linkbtn" @click="sure = 'POST'">{{ t("extNew") }}</button><button type="button" class="linkbtn bad" @click="sure = 'DELETE'">{{ t("extOff") }}</button></div>
      <div v-else class="extbtns"><span>{{ t("extSure") }}</span><button type="button" class="btn quiet small" @click="sure = ''">{{ t("cancel") }}</button><button type="button" class="btn danger small" :disabled="busy" @click="ask(sure)">{{ t(sure === "POST" ? "extNew" : "extOff") }}</button></div>
    </template>
  </section>
  <section class="ext">
    <h3><Ic n="code" />GitHub</h3>
    <p>{{ t("extGit") }}</p>
    <form class="topicadd" @submit.prevent="open"><input v-model="where" type="text" inputmode="url" autocapitalize="off" autocomplete="off" spellcheck="false" maxlength="600" placeholder="https://github.com/owner/project" :aria-label="t('extGitLink')"><button class="btn" :disabled="!where.trim() || reading">{{ t(reading ? "fileReading" : "extGitOpen") }}</button></form>
    <p v-if="trouble" class="bad" role="alert">{{ trouble }}</p>
  </section>
  <section class="ext">
    <h3>{{ t("extLater") }}</h3>
    <p><b>Google Drive</b>: {{ t("extDrive") }}</p><p><b>Notion</b>: {{ t("extNotion") }}</p>
  </section>
</template>
