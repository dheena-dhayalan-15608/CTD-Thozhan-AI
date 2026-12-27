<script setup>
/* One Learn Space: the chats, the notes and the study plan its members share, and the members. What is shared is a copy
   that a member chose; nothing else of theirs is here. */
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from "vue";
import Face from "./Face.vue";
import Ic from "./Ic.vue";
import SideIcon from "./SideIcon.vue";
import SpaceMembers from "./SpaceMembers.vue";
import SpaceThing from "./SpaceThing.vue";
import { request } from "../api.js";
import { useChats } from "../stores/chats.js";
import { useNotebook } from "../stores/notebook.js";
import { usePlanner, MAX_PLAN } from "../stores/planner.js";
import { useSettings } from "../stores/settings.js";
import { useSpaces } from "../stores/spaces.js";
import { nextDay, niceDay, niceTime } from "../lib/days.js";
import { clock } from "../lib/when.js";
import { useTranslate } from "../stores/translate.js";
import { t } from "../i18n.js";
const props = defineProps({ id: { type: String, required: true }, project: { type: String, default: "" } });
const emit = defineEmits(["back", "open", "report"]);
const spaces = useSpaces(), chats = useChats(), book = useNotebook(), planner = usePlanner(), settings = useSettings(), { tr, was } = useTranslate();
const s = ref(null), gone = ref(false), failed = ref(false), tab = ref("chat"), item = ref(""), picking = ref(false), form = ref(null), busy = ref(false), trouble = ref(""), said = ref(""), find = ref(""), thing = ref(null), first = ref(null), sure = ref(""), newer = ref(null);
let read = 0, turn = 0;
/* only the last question counts: a slow answer about another space, or an older one, is put aside */
async function load() {
  const n = ++turn;
  failed.value = false;
  try { const got = await spaces.call("GET", "/" + props.id); if (n === turn) { s.value = got; read = Date.now(); } }
  catch (e) { if (n !== turn) return; if (e?.status === 404) gone.value = true; else failed.value = true; }
}
function changed(v) { turn++; s.value = v; }
watch(() => props.id, () => { s.value = null; gone.value = false; item.value = ""; pick("chat"); load(); }, { immediate: true });
/* others add things too: looked at again when the learner comes back to the page */
const seen = () => { if (!document.hidden && Date.now() - read > 30000 && !busy.value) { load(); thing.value?.load(); } };
onMounted(() => document.addEventListener("visibilitychange", seen));
onBeforeUnmount(() => document.removeEventListener("visibilitychange", seen));

const TABS = ["chat", "note", "plan", "members"];
const things = computed(() => (s.value?.items || []).filter(x => x.kind === tab.value));
const plans = computed(() => things.value.map(x => ({ ...x, next: nextDay({ ...x, kind: x.what }, planner.today) })).sort((a, b) => (a.next || "9").localeCompare(b.next || "9") || (a.time || "24").localeCompare(b.time || "24")));
const who = key => s.value.members.find(m => m.key === key) || { name: "?", avatar: "" };
const when = x => [niceDay(x.next || x.day, settings.lang, planner.today), x.time && niceTime(x.time, settings.lang), x.repeat && t("rep_" + x.repeat), x.what === "exam" && t("kind_exam")].filter(Boolean).join(" · ");
const has = x => planner.plans.some(p => p.title === x.title && p.day === x.day && p.kind === x.what && (p.time || "") === (x.time || "") && (p.repeat || "") === (x.repeat || ""));
/* the learner's own things to choose from: those of the project this space was made from come first */
const choices = computed(() => {
  const q = find.value.trim().toLocaleLowerCase();
  const all = tab.value === "chat" ? chats.sorted.map(c => ({ id: c.id, title: c.title || t("newChat"), at: c.updated, here: !!props.project && c.project === props.project })) : book.sorted.map(n => ({ id: n.id, title: n.title.trim() || n.text.trim().slice(0, 60), at: n.at }));
  return all.filter(c => !q || (c.title + " " + tr(c.title)).toLocaleLowerCase().includes(q)).sort((a, b) => !!b.here - !!a.here);
});
function pick(k) { tab.value = k; picking.value = false; newer.value = form.value = null; trouble.value = said.value = find.value = sure.value = ""; }
async function bodyOf(kind, id) {
  if (kind === "note") { const n = book.notes.find(x => x.id === id); return { kind, title: n.title.trim() || n.text.trim().slice(0, 60), text: n.text }; }
  const c = chats.list.find(x => x.id === id), messages = c.messages || (await request("GET", "/chats/" + id)).chat.messages;
  return { kind, title: c.title || t("newChat"), messages: messages.filter(m => m.content?.trim() && !m.help).map(({ role, content, web }) => ({ role, content, ...(web?.length ? { web } : {}) })) };
}
async function run(fn, done = "") {
  const id = props.id, same = () => id === props.id;
  busy.value = true; trouble.value = said.value = "";
  try { await fn(); if (same()) await load(); if (same()) said.value = done; return same(); } catch (e) { if (same()) trouble.value = t({ too_long: "spLong", space_things: "spThingsFull" }[e?.code] || "spFailed"); return false; } finally { busy.value = false; }
}
const share = async c => { const kind = tab.value; if (await run(async () => spaces.call("POST", "/" + props.id + "/items", await bodyOf(kind, c.id)), t("spShared")) && tab.value === kind) picking.value = false; };
/* newer: the shared thing that gets a newer copy, only while the learner is choosing it */
function renew(x) { newer.value = x; item.value = ""; tab.value = x.kind; picking.value = true; find.value = ""; }
async function again(c) { const x = newer.value; if (await run(async () => spaces.call("PUT", "/" + props.id + "/items/" + x.id, await bodyOf(x.kind, c.id)), t("spRenewed")) && newer.value === x) { picking.value = false; newer.value = null; } }
function plan() { form.value = { title: "", what: "study", day: planner.today, time: "", repeat: "" }; nextTick(() => first.value?.focus()); }
async function addPlan() { const f = form.value, was = JSON.stringify(f); if (await run(() => spaces.call("POST", "/" + props.id + "/items", { kind: "plan", ...f }), t("spPlanAdded")) && form.value === f && JSON.stringify(f) === was) form.value = null; }
const drop = x => run(() => spaces.call("DELETE", "/" + props.id + "/items/" + x.id)).then(() => { sure.value = ""; });
function mine(x) { if (planner.put({ title: x.title, kind: x.what, day: x.day, time: x.time, repeat: x.repeat })) said.value = t("spInMine"); else trouble.value = t("planFull"); }
</script>
<template>
  <SpaceThing v-if="item && s" ref="thing" :key="item" :space="s" :item="item" @back="item = ''" @gone="item = ''; load()" @copy="x => emit('open', chats.adopt(x.title, x.messages))" @report="x => emit('report', x)" @renew="renew" />
  <template v-else>
    <button type="button" class="backbtn" @click="emit('back')"><Ic n="back" />{{ t("projects") }}</button>
    <p v-if="gone" class="notice" role="status">{{ t("spGone") }}</p>
    <p v-else-if="failed" class="bad" role="alert">{{ t("spFailed") }} <button type="button" class="linkbtn" @click="load">{{ t("retry") }}</button></p>
    <p v-else-if="!s" class="quiet" role="status">{{ t("spOpening") }}</p>
    <template v-else>
      <header class="spacetop"><h3><SideIcon n="space" /><span :title="was(s.name)">{{ tr(s.name) }}</span></h3><button type="button" class="faces-few" :aria-label="t('spSeeMembers', { n: s.members.length })" @click="pick('members')"><Face v-for="m in s.members.slice(0, 5)" :key="m.key" :show="m.avatar" :name="m.name" /><span v-if="s.members.length > 5">+{{ s.members.length - 5 }}</span></button></header>
      <div class="speaks" v-radios role="radiogroup" :aria-label="t('spParts')"><button v-for="k in TABS" :key="k" type="button" role="radio" :aria-checked="tab === k" @click="pick(k)">{{ t("spTab_" + k) }}<template v-if="k === 'members' && s.waiting?.length"> ({{ s.waiting.length }})</template></button></div>
      <SpaceMembers v-if="tab === 'members'" :id="id" :given="s" @changed="changed" @left="emit('back')" />
      <template v-else>
        <p v-if="trouble" class="bad" role="alert">{{ trouble }}</p><p v-else-if="said" class="notice" role="status">{{ said }}</p>
        <form v-if="form" class="stack planform" @submit.prevent="addPlan">
          <h3>{{ t("spPlanNew") }}</h3>
          <div class="speaks" v-radios role="radiogroup" :aria-label="t('planKind')"><button v-for="k in ['study', 'exam']" :key="k" type="button" role="radio" :aria-checked="form.what === k" @click="form.what = k">{{ t("kind_" + k) }}</button></div>
          <label>{{ t(form.what === "exam" ? "planExam" : "planTopic") }}<input ref="first" v-model="form.title" :maxlength="MAX_PLAN" required></label>
          <div class="planwhen"><label>{{ t("planDay") }}<input v-model="form.day" type="date" :min="planner.today" required></label><label>{{ t("planTime") }}<input v-model="form.time" type="time"></label>
            <label v-if="form.what === 'study'">{{ t("planRepeat") }}<select v-model="form.repeat"><option value="">{{ t("rep_once") }}</option><option value="daily">{{ t("rep_daily") }}</option><option value="weekly">{{ t("rep_weekly") }}</option></select></label></div>
          <div class="pair"><button type="button" class="btn quiet" @click="form = null">{{ t("cancel") }}</button><button class="btn" :disabled="busy || !form.title.trim() || !form.day">{{ t("add") }}</button></div>
        </form>
        <section v-else-if="picking" class="ext picker">
          <h3>{{ t(newer ? "spPickNew" : "spPick_" + tab) }}</h3><p class="quiet">{{ t("spPickWhat") }}</p>
          <label v-if="choices.length > 6 || find" class="find"><Ic n="search" /><input v-model="find" type="search" :placeholder="t('search')" :aria-label="t('search')"></label>
          <p v-if="!choices.length" class="quiet">{{ t("spNothing_" + tab) }}</p>
          <ul class="notelist"><li v-for="c in choices" :key="c.id"><button type="button" :disabled="busy" @click="newer ? again(c) : share(c)"><b :title="was(c.title)">{{ tr(c.title) }}</b><small>{{ clock(c.at, settings.lang) }}</small></button></li></ul>
          <button type="button" class="btn quiet" @click="picking = false; newer = null">{{ t("cancel") }}</button>
        </section>
        <template v-else>
          <button type="button" class="btn" @click="tab === 'plan' ? plan() : (picking = true)"><Ic n="plus" />{{ t("spAdd_" + tab) }}</button>
          <p v-if="!things.length" class="quiet">{{ t("spNone_" + tab) }}</p>
          <ul v-else-if="tab !== 'plan'" class="people"><li v-for="x in things" :key="x.id"><Face :show="who(x.by).avatar" :name="who(x.by).name" /><button type="button" class="who-is" @click="item = x.id"><b :title="was(x.title)">{{ tr(x.title) }}</b><small>{{ t("spBy", { name: who(x.by).name, time: clock(x.at, settings.lang) }) }}</small></button><Ic n="chevron" class="to" /></li></ul>
          <ul v-else class="people"><li v-for="x in plans" :key="x.id"><Face :show="who(x.by).avatar" :name="who(x.by).name" /><span class="who-is"><b :title="was(x.title)">{{ tr(x.title) }}</b><small>{{ when(x) }}</small></span>
            <span class="deeds"><template v-if="sure === x.id"><span class="quiet">{{ t("planDelete") }}</span><button type="button" class="btn quiet small" @click="sure = ''">{{ t("cancel") }}</button><button type="button" class="btn danger small" :disabled="busy" @click="drop(x)">{{ t("remove") }}</button></template>
              <template v-else><span v-if="has(x)" class="quiet"><Ic n="check" />{{ t("spHave") }}</span><button v-else type="button" class="btn quiet small" :aria-label="t('spToMineName', { name: tr(x.title) })" @click="mine(x)">{{ t("spToMine") }}</button><button v-if="x.by === s.me || s.owner" type="button" class="iconbtn" :aria-label="t('removeName', { name: tr(x.title) })" :title="t('remove')" @click="sure = x.id"><Ic n="trash" /></button></template></span></li></ul>
        </template>
      </template>
    </template>
  </template>
</template>
