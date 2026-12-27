<script setup>
/* Customize: a learner's own skills, hooks and plugins, the library that everybody shares, and, for the owner of the
   site, what waits to be read. Amen's server decides who the owner is, and checks everything again. */
import { computed, nextTick, onBeforeUnmount, onMounted, ref } from "vue";
import Ic from "./Ic.vue";
import SideIcon from "./SideIcon.vue";
import CustomForm from "./CustomForm.vue";
import CustomZip from "./CustomZip.vue";
import CustomThing from "./CustomThing.vue";
import { request } from "../api.js";
import { blank, fromFile, newId, pure, toFile, wrong, KINDS } from "../lib/custom.js";
import { fromZip, isZip, toZip, ZipError } from "../lib/plugin.js";
import { useCustomize } from "../stores/customize.js";
import { useSettings } from "../stores/settings.js";
import { t } from "../i18n.js";
const props = defineProps({ site: { type: Array, default: () => [] } });
const emit = defineEmits(["page", "ask"]);
const mine = useCustomize(), settings = useSettings();
const tab = ref("mine"), state = ref(null), failed = ref(false), draft = ref(null), busy = ref(""), said = ref(""), trouble = ref(""), sure = ref(""), kind = ref(""), picker = ref(null), tools = ref({}), allowed = ref([]);
const siteName = s => (settings.lang === "ta" && s.nameTa) || s.name;
const skills = computed(() => [...props.site.map(s => ({ ...s, name: siteName(s) })), ...mine.skills]);

async function load() { failed.value = false; try { state.value = await mine.read(true); } catch { failed.value = true; } }
onMounted(load);
const tabs = computed(() => ["mine", "shared", ...(state.value?.owner ? ["waiting"] : [])]);
/* A file takes a moment to read. When the learner has cancelled or gone on to something else by then, it is left alone. */
let reading = 0;
function leaveFile() { reading++; if (busy.value === "zip") busy.value = ""; }
onBeforeUnmount(leaveFile);
function go(k) { leaveFile(); tab.value = k; draft.value = null; said.value = trouble.value = sure.value = ""; }
const status = x => (state.value?.waiting?.includes(x.id) ? "waiting" : state.value?.shared?.includes(x.id) ? "shared" : x.asked && state.value ? "no" : "");
const chosen = computed(() => mine.items.filter(x => x.kind === "lib").map(x => ({ ...mine.library.find(l => l.id === x.id), id: x.id, on: x.on })).filter(x => x.kind));
/* servers are not among the learner's own: they are only suggested */
const suggested = computed(() => (state.value?.waiting || []).filter(id => !mine.used(id)));
const shelf = computed(() => mine.library.filter(x => !kind.value || x.kind === kind.value).slice().sort((a, b) => a.name.localeCompare(b.name)));

function write(d) { leaveFile(); said.value = trouble.value = sure.value = ""; draft.value = d; }
async function upload(file) {
  picker.value.value = "";
  if (!file) return;
  if (isZip(file)) return plugin(file);
  leaveFile();
  const turn = reading, d = file.size < 200000 ? fromFile(file.name, await file.text()) : null;
  if (turn !== reading) return;
  /* a plugin saved from here before plugins were zips */
  if (d?.kind === "plugin") { const bad = wrong(d); if (bad) { trouble.value = t(bad); return; } return save(d); }
  if (d) write(d); else { trouble.value = t("cuBadFile"); }
}
/* A plugin is added as it is in the zip, or takes the place of the one with this id */
async function plugin(file, id = "") {
  leaveFile();
  const turn = reading;
  said.value = trouble.value = ""; busy.value = "zip";
  try {
    const { plugin: d, left } = await fromZip(file, props.site.map(s => s.id));
    if (turn !== reading) return;
    await save({ ...d, id });
    if (left && said.value) said.value += " " + t("cuZipLeft", { n: left });
  } catch (e) { if (turn === reading) trouble.value = e instanceof ZipError ? t(e.code, e.words) : t("cuZipBad"); } finally { if (turn === reading) busy.value = ""; }
}
/* what can go wrong on the way to the server */
const words = e => t({ asked_full: "cuAskedFull", waiting_full: "cuAskedFull", server_url: "cuNoServer", hook_skill: "cuHookNeeds", server_down: "cuServerDown", no_tools: "cuNoTools", too_long: "skillLong", library_full: "cuLibraryFull" }[e?.code] || "skillFailed");
async function run(key, fn, done) {
  busy.value = key; said.value = trouble.value = "";
  try { await fn(); await load(); said.value = done; sure.value = ""; return true; } catch (e) { trouble.value = words(e); return false; } finally { busy.value = ""; }
}
async function save(d) {
  if (d.kind === "server") { if (await run("form", () => request("POST", "/library", { age: "adult", item: { ...pure(d), id: newId() } }), t("cuSuggested"))) draft.value = null; return; }
  const x = mine.put(d);
  if (!x) { trouble.value = t("cuFull"); return; }
  draft.value = null; said.value = t("cuSaved");
  nextTick(() => document.getElementById("cu-" + x.id)?.scrollIntoView({ block: "nearest" }));
}
const share = x => run(x.id, async () => { mine.asked(x.id, true); await mine.flush(); await request("POST", "/library", { age: "adult", item: { ...pure(x), id: x.id } }); }, t("cuShared"));
const takeBack = id => run(id, async () => { await request("DELETE", "/library/mine/" + id); mine.asked(id, false); }, "");
function remove(x) { if (status(x) === "waiting") takeBack(x.id); mine.remove(x.id); sure.value = ""; }
const review = (q, ok) => run(q.key, () => request("POST", "/library/review", { key: q.key, ok, ...(q.item.kind === "server" ? { tools: allowed.value } : {}) }), t(ok ? "cuApproved" : "cuDeclined"));
async function look(q) { busy.value = q.key; trouble.value = ""; try { tools.value = { ...tools.value, [q.key]: (await request("POST", "/library/look", { key: q.key })).tools }; allowed.value = [...allowed.value, ...tools.value[q.key].filter(x => x.reads).map(x => x.name)]; } catch (e) { trouble.value = words(e); } busy.value = ""; }
const drop = x => run(x.id, () => request("DELETE", "/library/" + x.id), t("cuDropped"));
const ICON = { skill: "skill", hook: "hook", plugin: "customize", server: "extensions" };
</script>
<template>
  <p class="quiet">{{ t("cuWhat") }}</p>
  <div class="speaks" v-radios role="radiogroup" :aria-label="t('actShow')"><button v-for="k in tabs" :key="k" type="button" role="radio" :aria-checked="tab === k" @click="go(k)">{{ t("cuTab_" + k) }}<template v-if="k === 'waiting' && state.queue.length"> ({{ state.queue.length }})</template></button></div>
  <p v-if="failed" class="bad" role="alert">{{ t("cuFailed") }} <button type="button" class="linkbtn" @click="load">{{ t("retry") }}</button></p>
  <CustomZip v-if="draft?.kind === 'plugin'" :key="'zip' + draft.id" :name="draft.id && draft.name" :busy="busy === 'zip'" :trouble="trouble" @file="f => plugin(f, draft.id)" @cancel="write(null)" />
  <CustomForm v-else-if="draft" :key="draft.id + draft.kind + draft.name" :draft="draft" :skills="skills" :busy="busy === 'form'" :trouble="trouble" @save="save" @cancel="write(null)" />
  <template v-else>
    <p v-if="trouble" class="bad" role="alert">{{ trouble }}</p><p v-else-if="said" class="notice" role="status">{{ said }}</p>
    <template v-if="tab === 'mine'">
      <div class="extbtns"><button v-for="k in KINDS" :key="k" type="button" :class="['btn', 'small', { quiet: k !== 'skill' }]" @click="write(blank(k))"><Ic n="plus" />{{ t("cuAdd_" + k) }}</button><button type="button" class="btn quiet small" @click="picker.click()"><Ic n="file" />{{ t("cuUpload") }}</button></div>
      <input ref="picker" type="file" hidden accept=".zip,.json,.md,.txt" @change="upload($event.target.files[0])">
      <p v-if="!mine.saved" class="quiet" role="status">{{ t("cuUnsaved") }}</p>
      <p v-if="!mine.own.length && !chosen.length" class="quiet">{{ t("cuEmpty") }}</p>
      <section v-for="x in mine.own" :id="'cu-' + x.id" :key="x.id" class="ext thing">
        <h3><SideIcon :n="ICON[x.kind]" /><span>{{ x.name }}</span><small>{{ t(x.kind + "1") }}</small><button type="button" class="switch" role="switch" :aria-checked="x.on" :aria-label="t('cuUseIt', { name: x.name })" @click="mine.turn(x.id, !x.on)"><i aria-hidden="true" /></button></h3>
        <p v-if="x.about">{{ x.about }}</p>
        <details><summary>{{ t("cuInsideIt") }}</summary><CustomThing :x="x" :skills="skills" /></details>
        <p v-if="status(x)" class="quiet">{{ t("cuState_" + status(x)) }}</p>
        <div v-if="sure === 'share' + x.id" class="extbtns"><span>{{ t("cuShareSure") }}</span><button type="button" class="btn quiet small" @click="sure = ''">{{ t("cancel") }}</button><button type="button" class="btn small" :disabled="!!busy" @click="share(x)">{{ t("cuShare") }}</button></div>
        <div v-else-if="sure === 'remove' + x.id" class="extbtns"><span>{{ t("planDelete") }}</span><button type="button" class="btn quiet small" @click="sure = ''">{{ t("cancel") }}</button><button type="button" class="btn danger small" @click="remove(x)">{{ t("remove") }}</button></div>
        <div v-else class="extbtns"><button type="button" class="linkbtn" @click="write(x)">{{ t(x.kind === "plugin" ? "cuZipNew" : "edit") }}</button><button v-if="status(x) === 'waiting'" type="button" class="linkbtn" :disabled="!!busy" @click="takeBack(x.id)">{{ t("cuBack") }}</button><button v-else type="button" class="linkbtn" @click="sure = 'share' + x.id">{{ t(status(x) === "shared" ? "cuShareNew" : "cuShare") }}</button><button type="button" class="linkbtn" @click="x.kind === 'plugin' ? toZip(x) : toFile(x)">{{ t("download") }}</button><button type="button" class="linkbtn bad" @click="sure = 'remove' + x.id">{{ t("remove") }}</button></div>
      </section>
      <section v-for="x in chosen" :key="x.id" class="ext thing">
        <h3><SideIcon :n="ICON[x.kind]" /><span>{{ x.name }}</span><small>{{ t(x.kind + "1") }}</small><button type="button" class="switch" role="switch" :aria-checked="x.on" :aria-label="t('cuUseIt', { name: x.name })" @click="mine.turn(x.id, !x.on)"><i aria-hidden="true" /></button></h3>
        <p v-if="x.about">{{ x.about }}</p><p v-if="x.kind === 'server'" class="quiet">{{ t("cuServerNote") }}</p>
        <div v-if="x.kind === 'plugin' && x.on && x.prompts.length" class="extbtns"><button v-for="p in x.prompts" :key="p" type="button" class="btn quiet small start" @click="emit('ask', p)">{{ p }}</button></div>
        <div class="extbtns"><span class="quiet">{{ t("cuFromLibrary") }}</span><button type="button" class="linkbtn" @click="mine.use(x.id, false)">{{ t("cuStop") }}</button></div>
      </section>
      <p v-for="id in suggested" :key="id" class="quiet">{{ t("cuOneSuggested") }} <button type="button" class="linkbtn" :disabled="!!busy" @click="takeBack(id)">{{ t("cuBack") }}</button></p>
      <ul class="looks">
        <li><button type="button" class="into" @click="emit('page', 'memory')"><SideIcon n="memory" /><span><b>{{ t("memory") }}</b><small>{{ t("cuMemory") }}</small></span><Ic n="chevron" /></button></li>
        <li><button type="button" class="into" @click="emit('page', 'skills')"><SideIcon n="skill" /><span><b>{{ t("cuSite") }}</b><small>{{ t("skillsRow") }}</small></span><Ic n="chevron" /></button></li>
      </ul>
    </template>
    <template v-else-if="tab === 'shared'">
      <p>{{ t("cuSharedWhat") }}</p>
      <div v-if="mine.library.length" class="speaks" v-radios role="radiogroup" :aria-label="t('cuKind')"><button v-for="k in ['', ...KINDS]" :key="k" type="button" role="radio" :aria-checked="kind === k" @click="kind = k">{{ t(k ? "cuAll_" + k : "actg_all") }}</button></div>
      <p v-if="!shelf.length" class="quiet" role="status">{{ t("cuNoShared") }}</p>
      <section v-for="x in shelf" :key="x.id" class="ext thing">
        <h3><SideIcon :n="ICON[x.kind]" /><span>{{ x.name }}</span><small>{{ t(x.kind + "1") }}</small></h3>
        <p v-if="x.about">{{ x.about }}</p><p v-if="x.kind === 'server'" class="quiet">{{ t("cuServerNote") }}</p>
        <details><summary>{{ t("cuInsideIt") }}</summary><CustomThing :x="x" :skills="skills" /></details>
        <div v-if="sure === 'drop' + x.id" class="extbtns"><span>{{ t("skillRemoveSure", { name: x.name }) }}</span><button type="button" class="btn quiet small" @click="sure = ''">{{ t("cancel") }}</button><button type="button" class="btn danger small" :disabled="!!busy" @click="drop(x)">{{ t("remove") }}</button></div>
        <div v-else class="extbtns"><button type="button" :class="['btn', 'small', { quiet: mine.used(x.id) }]" @click="mine.use(x.id, !mine.used(x.id))">{{ t(mine.used(x.id) ? "cuStop" : "cuUse") }}</button><button v-if="state?.owner" type="button" class="linkbtn bad" @click="sure = 'drop' + x.id">{{ t("cuDrop") }}</button></div>
      </section>
      <p class="quiet">{{ t("cuTell") }} <button type="button" class="linkbtn" @click="emit('page', 'connect')">{{ t("connect") }}</button></p>
    </template>
    <template v-else>
      <p>{{ t("cuWaitingWhat") }}</p>
      <p v-if="!state.queue.length" class="quiet" role="status">{{ t("cuNoWaiting") }}</p>
      <section v-for="q in state.queue" :key="q.key" class="ext thing">
        <h3><SideIcon :n="ICON[q.item.kind]" /><span>{{ q.item.name }}</span><small>{{ t(q.item.kind + "1") }}</small></h3>
        <p v-if="q.again" class="quiet">{{ t("cuAgain") }}</p><p v-if="q.item.about">{{ q.item.about }}</p>
        <CustomThing :x="q.item" :skills="skills" />
        <template v-if="q.item.kind === 'server'">
          <button v-if="!tools[q.key]" type="button" class="btn quiet small" :disabled="!!busy" @click="look(q)">{{ t("cuLook") }}</button>
          <fieldset v-else class="parts"><legend>{{ t("cuAllow") }}</legend><p v-if="!tools[q.key].length" class="quiet">{{ t("cuNoToolsHere") }}</p>
            <label v-for="x in tools[q.key]" :key="x.name" class="tick"><input v-model="allowed" type="checkbox" :value="x.name" :disabled="x.reads === false"><span><b>{{ x.name }}</b> <small>{{ x.about }}</small><small>{{ t(x.reads ? "cuReads" : x.reads === false ? "cuChanges" : "cuUnsaid") }}</small></span></label></fieldset>
        </template>
        <div class="extbtns"><button type="button" class="btn small" :disabled="!!busy || (q.item.kind === 'server' && !tools[q.key]?.some(x => allowed.includes(x.name)))" @click="review(q, true)">{{ t("cuApprove") }}</button><button type="button" class="btn quiet small danger" :disabled="!!busy" @click="review(q, false)">{{ t("cuDecline") }}</button></div>
      </section>
    </template>
  </template>
</template>
