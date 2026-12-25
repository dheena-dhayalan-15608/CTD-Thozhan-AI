<script setup>
/* One chat or note that a member shared, to read, with what the others say about it. Nobody can write in another learner's
   chat: "Continue in a copy" makes the reader's own. */
import { computed, onMounted, ref } from "vue";
import Face from "./Face.vue";
import Ic from "./Ic.vue";
import SideIcon from "./SideIcon.vue";
import { useNotebook } from "../stores/notebook.js";
import { useSettings } from "../stores/settings.js";
import { useSpaces } from "../stores/spaces.js";
import { render } from "../lib/markdown.js";
import { clock } from "../lib/when.js";
import { t } from "../i18n.js";
const props = defineProps({ space: { type: Object, required: true }, item: { type: String, required: true } });
const emit = defineEmits(["back", "copy", "gone", "report", "renew"]);
const spaces = useSpaces(), settings = useSettings(), book = useNotebook();
const x = ref(null), failed = ref(false), busy = ref(false), trouble = ref(""), words = ref(""), sure = ref(""), kept = ref(false), at = "/" + props.space.id + "/items/" + props.item;
async function load() { failed.value = false; try { x.value = await spaces.call("GET", at); } catch { failed.value = true; } }
onMounted(load);
defineExpose({ load });
const who = key => props.space.members.find(m => m.key === key) || { name: "?", avatar: "" };
const mine = computed(() => x.value?.by === props.space.me);
const said = computed(() => (x.value ? (settings.lang, (x.value.messages || [{ role: "assistant", content: x.value.text }]).map(m => ({ role: m.role, content: m.content, web: m.web, out: m.role === "assistant" ? render(m.content, m.web || [], { whole: true }) : null }))) : []));
async function code(e, m) { const b = e.target.closest('[data-act="copy"]'); if (b) try { await navigator.clipboard.writeText(m.out.codes[Number(b.dataset.i)].code); b.textContent = t("copied"); setTimeout(() => { b.textContent = t("copy"); }, 1600); } catch { /* the browser refused */ } }
async function run(fn) { busy.value = true; trouble.value = ""; try { await fn(); return true; } catch (e) { trouble.value = t(e?.code === "comments_full" ? "spCommentsFull" : "spFailed"); return false; } finally { busy.value = false; } }
async function say() { const text = words.value.trim(); if (text && await run(async () => { x.value.comments.push(await spaces.call("POST", at + "/comments", { text })); })) words.value = ""; }
const unsay = c => run(async () => { await spaces.call("DELETE", at + "/comments/" + c.id); x.value.comments = x.value.comments.filter(y => y !== c); });
async function drop() { if (await run(() => spaces.call("DELETE", at))) emit("gone"); }
function keep() { const ok = book.add(x.value.title, x.value.text); if (ok) kept.value = true; else trouble.value = t("notesFull"); }
</script>
<template>
  <button type="button" class="backbtn" @click="emit('back')"><Ic n="back" />{{ space.name }}</button>
  <p v-if="failed" class="bad" role="alert">{{ t("spFailed") }} <button type="button" class="linkbtn" @click="load">{{ t("retry") }}</button></p>
  <p v-else-if="!x" class="quiet" role="status">{{ t("spOpening") }}</p>
  <template v-else>
    <header class="shareby"><h3>{{ x.title }}</h3><p class="quiet"><Face :show="who(x.by).avatar" :name="who(x.by).name" />{{ t("spBy", { name: who(x.by).name, time: clock(x.at, settings.lang) }) }}</p></header>
    <div class="extbtns">
      <button v-if="x.kind === 'chat'" type="button" class="btn" @click="emit('copy', x)"><SideIcon n="chat" />{{ t("spContinue") }}</button>
      <button v-else type="button" class="btn" :disabled="kept" @click="keep"><Ic :n="kept ? 'check' : 'note'" />{{ t(kept ? "noteKept" : "noteKeep") }}</button>
      <button v-if="mine" type="button" class="linkbtn" :disabled="busy" @click="emit('renew', x)">{{ t("spRenew") }}</button>
      <button v-if="!mine" type="button" class="linkbtn" @click="emit('report', { question: t('spaces') + ': ' + x.title, answer: said.map(m => m.content).join('\n\n').slice(0, 9000) })">{{ t("report") }}</button>
      <template v-if="mine || space.owner"><template v-if="sure === 'drop'"><span>{{ t("spDropSure") }}</span><button type="button" class="btn quiet small" @click="sure = ''">{{ t("cancel") }}</button><button type="button" class="btn danger small" :disabled="busy" @click="drop">{{ t("spDrop") }}</button></template><button v-else type="button" class="linkbtn bad" @click="sure = 'drop'">{{ t("spDrop") }}</button></template>
    </div>
    <p v-if="trouble" class="bad" role="alert">{{ trouble }}</p>
    <div class="sharedtext"><template v-for="(m, i) in said" :key="i">
      <div v-if="m.role === 'user'" class="asked"><b>{{ who(x.by).name }}</b><p>{{ m.content }}</p></div>
      <div v-else class="told"><b v-if="x.kind === 'chat'">{{ t("amen") }}</b><div class="prose" @click="code($event, m)" v-html="m.out.html" /><div v-if="m.web?.length" class="sources"><span>{{ t("fromWeb") }}</span><a v-for="w in m.web" :key="w.n" :href="w.url" :title="w.title" target="_blank" rel="noopener noreferrer nofollow"><b>{{ w.n }}</b>{{ w.site }}</a></div></div>
    </template></div>
    <section class="toolset"><h3>{{ t("spComments") }}</h3>
      <p v-if="!x.comments.length" class="quiet">{{ t("spNoComments") }}</p>
      <ul v-else class="people comments"><li v-for="c in x.comments" :key="c.id"><Face :show="who(c.by).avatar" :name="who(c.by).name" /><span class="who-is"><b>{{ who(c.by).name }}</b> <small>{{ clock(c.at, settings.lang) }}</small><span class="said">{{ c.text }}</span></span>
        <span class="deeds"><button v-if="c.by !== space.me" type="button" class="linkbtn" :aria-label="t('spReportName', { name: who(c.by).name })" @click="emit('report', { question: t('spaces') + ': ' + t('spComments'), answer: c.text })">{{ t("report") }}</button><button v-if="c.by === space.me || space.owner" type="button" class="iconbtn" :disabled="busy" :aria-label="t('spUnsay', { name: who(c.by).name })" :title="t('remove')" @click="unsay(c)"><Ic n="trash" /></button></span></li></ul>
      <form class="stack" @submit.prevent="say"><label>{{ t("spSay") }}<textarea v-model="words" rows="3" maxlength="1000" /></label><button class="btn" :disabled="busy || !words.trim()">{{ t("spSend") }}</button></form>
    </section>
  </template>
</template>
