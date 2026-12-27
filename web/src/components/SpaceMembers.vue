<script setup>
/* The members of a Learn Space, as a table: who asks to join, who is in, and the link that brings people here. Only names
   and pictures are shown; the server sends nothing else about a member. */
import { computed, ref, watch } from "vue";
import Face from "./Face.vue";
import Ic from "./Ic.vue";
import SideIcon from "./SideIcon.vue";
import { useSettings } from "../stores/settings.js";
import { useSpaces } from "../stores/spaces.js";
import { useTranslate } from "../stores/translate.js";
import { t } from "../i18n.js";
const props = defineProps({ id: { type: String, required: true }, given: { type: Object, default: null } });
const emit = defineEmits(["changed", "left"]);
const spaces = useSpaces(), settings = useSettings(), MOST = 30;      // as in functions/amen/lib/spaces.js
const s = ref(props.given), failed = ref(false), busy = ref(false), trouble = ref(""), said = ref(""), sure = ref(""), copied = ref(false), naming = ref(null);
let turn = 0;
/* only the last question counts, so that the name shown and the space that a button changes are always the same */
async function load() { const n = ++turn; failed.value = false; try { const got = await spaces.call("GET", "/" + props.id); if (n === turn) s.value = got; } catch { if (n === turn) failed.value = true; } }
watch(() => props.id, () => { turn++; s.value = props.given; sure.value = trouble.value = said.value = ""; naming.value = null; if (!s.value) load(); }, { immediate: true });
watch(() => props.given, g => { if (g) s.value = g; });
const link = computed(() => (s.value?.code ? spaces.linkOf(props.id, s.value.code) : ""));
const day = at => new Intl.DateTimeFormat(settings.lang === "ta" ? "ta-IN" : "en-IN", { day: "numeric", month: "short", year: "numeric" }).format(at);
async function run(method, path, body, done = "") {
  const id = props.id, same = () => id === props.id;
  busy.value = true; trouble.value = said.value = "";
  try { await spaces.call(method, "/" + id + path, body); if (same()) sure.value = ""; await Promise.all([same() && load(), spaces.load()]); if (same()) { said.value = done; emit("changed", s.value); } return same(); }
  catch (e) { if (same()) trouble.value = t(e?.code === "space_full" ? "spFull" : "spFailed"); return false; } finally { busy.value = false; }
}
const { tr, was } = useTranslate();
async function leave(method, path) { const id = props.id; busy.value = true; trouble.value = ""; try { await spaces.call(method, "/" + id + path); await spaces.load(); if (id === props.id) emit("left"); } catch { if (id === props.id) trouble.value = t("spFailed"); } busy.value = false; }
async function rename() { const was = naming.value; if (was.trim() && await run("PUT", "", { name: was.trim() }) && naming.value === was) naming.value = null; }
async function copy() { try { await navigator.clipboard.writeText(link.value); copied.value = true; setTimeout(() => { copied.value = false; }, 1600); } catch { /* the address can be selected by hand */ } }
</script>
<template>
  <p v-if="failed" class="bad" role="alert">{{ t("spFailed") }} <button type="button" class="linkbtn" @click="load">{{ t("retry") }}</button></p>
  <p v-else-if="!s" class="quiet" role="status">{{ t("spOpening") }}</p>
  <template v-else>
    <section class="ext spacehead">
      <form v-if="naming !== null" class="topicadd" @submit.prevent="rename"><input v-model="naming" maxlength="60" :aria-label="t('spName')"><button class="btn" :disabled="busy || !naming.trim()">{{ t("done") }}</button><button type="button" class="btn quiet" @click="naming = null">{{ t("cancel") }}</button></form>
      <h3 v-else><SideIcon n="space" /><span :title="was(s.name)">{{ tr(s.name) }}</span> <span class="ison">{{ t(s.owner ? "spYours" : "spMember") }}</span><button v-if="s.owner" type="button" class="iconbtn" :aria-label="t('renameName', { name: tr(s.name) })" :title="t('rename')" @click="naming = s.name"><Ic n="edit" /></button></h3>
      <div class="room"><progress :value="s.members.length" :max="MOST" :aria-label="t('spRoom', { n: s.members.length, m: MOST })" /><span class="quiet">{{ t("spRoom", { n: s.members.length, m: MOST }) }}</span></div>
      <template v-if="s.owner">
        <template v-if="link"><p>{{ t("spLinkWhat") }}</p>
          <div class="extbtns"><button type="button" class="btn" @click="copy"><Ic :n="copied ? 'check' : 'copy'" />{{ t(copied ? "copied" : "spCopy") }}</button><button type="button" class="linkbtn" :disabled="busy" @click="run('PUT', '', { code: 'new' }, t('spNewLinkDone'))">{{ t("extNew") }}</button><button type="button" class="linkbtn bad" :disabled="busy" @click="run('PUT', '', { code: 'off' })">{{ t("spLinkOff") }}</button></div>
          <input class="extlink" readonly :value="link" :aria-label="t('spLink')" @focus="$event.target.select()"></template>
        <div v-else class="extbtns"><span>{{ t("spNoLink") }}</span><button type="button" class="btn quiet small" :disabled="busy" @click="run('PUT', '', { code: 'new' })">{{ t("spMakeLink") }}</button></div>
      </template>
    </section>
    <p v-if="trouble" class="bad" role="alert">{{ trouble }}</p><p v-else-if="said" class="quiet" role="status">{{ said }}</p>
    <section v-if="s.waiting?.length" class="toolset"><h3>{{ t("spAsking", { n: s.waiting.length }) }}</h3><p class="quiet">{{ t("spAskingWhat") }}</p>
      <ul class="people"><li v-for="w in s.waiting" :key="w.key"><Face :show="w.avatar" :name="w.name" /><span class="who-is"><b>{{ w.name }}</b><small>{{ w.say || t("spNoWords") }}</small></span><span class="deeds"><button type="button" class="btn small" :disabled="busy" :aria-label="t('spLetInName', { name: w.name })" @click="run('POST', '/members/' + w.key, { ok: true })">{{ t("spLetIn") }}</button><button type="button" class="btn quiet small" :disabled="busy" :aria-label="t('spNoName', { name: w.name })" @click="run('POST', '/members/' + w.key, { ok: false })">{{ t("cuDecline") }}</button></span></li></ul></section>
    <section class="toolset"><h3>{{ t("spAll") }}</h3>
      <table class="members"><thead><tr><th scope="col">{{ t("skillName") }}</th><th scope="col">{{ t("spJoined") }}</th><th scope="col">{{ t("spRole") }}</th><th v-if="s.owner" scope="col"><span class="sr">{{ t("spDeeds") }}</span></th></tr></thead>
        <tbody><tr v-for="m in s.members" :key="m.key">
          <th scope="row"><Face :show="m.avatar" :name="m.name" /><span>{{ m.name }}<small v-if="m.key === s.me">{{ t("spYou") }}</small></span></th>
          <td :data-of="t('spJoined')">{{ day(m.at) }}</td><td :data-of="t('spRole')"><span class="tag">{{ t(m.role === "owner" ? "spOwner" : "spMember") }}</span></td>
          <td v-if="s.owner" class="deeds"><template v-if="m.key !== s.me">
            <template v-if="sure === 'out' + m.key || sure === 'crown' + m.key"><span class="quiet">{{ t(sure[0] === "o" ? "spOutSure" : "spCrownSure") }}</span><button type="button" class="btn quiet small" @click="sure = ''">{{ t("cancel") }}</button><button type="button" :class="['btn', 'small', { danger: sure[0] === 'o' }]" :disabled="busy" @click="sure[0] === 'o' ? run('DELETE', '/members/' + m.key) : run('POST', '/members/' + m.key, { role: 'owner' })">{{ t(sure[0] === "o" ? "spOut" : "spCrown") }}</button></template>
            <template v-else><button type="button" class="linkbtn" :aria-label="t('spCrownName', { name: m.name })" @click="sure = 'crown' + m.key">{{ t("spCrown") }}</button><button type="button" class="linkbtn bad" :aria-label="t('spOutName', { name: m.name })" @click="sure = 'out' + m.key">{{ t("spOut") }}</button></template></template></td>
        </tr></tbody></table></section>
    <p class="quiet">{{ t("spSee") }}</p>
    <div v-if="sure === 'end'" class="extbtns"><span>{{ t(s.owner ? "spEraseSure" : "spLeaveSure") }}</span><button type="button" class="btn quiet small" @click="sure = ''">{{ t("cancel") }}</button><button type="button" class="btn danger small" :disabled="busy" @click="s.owner ? leave('DELETE', '') : leave('DELETE', '/members/' + s.me)">{{ t(s.owner ? "spErase" : "spLeave") }}</button></div>
    <button v-else type="button" class="btn quiet danger" @click="sure = 'end'">{{ t(s.owner ? "spErase" : "spLeave") }}</button>
  </template>
</template>
