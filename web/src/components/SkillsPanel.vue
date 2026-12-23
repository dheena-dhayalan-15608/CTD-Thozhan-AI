<script>
import { ref } from "vue";
/* what the owner is writing stays here if Settings is closed by mistake */
const draft = ref(null);
</script>
<script setup>
/* Learners turn skills on or off for themselves. The owner of the site changes them for everyone; the server checks who
   that is. */
import { computed, nextTick, onMounted } from "vue";
import Ic from "./Ic.vue";
import { request } from "../api.js";
import { size } from "../lib/files.js";
import { useMemory } from "../stores/memory.js";
import { useSettings } from "../stores/settings.js";
import { t } from "../i18n.js";
const props = defineProps({ listed: { type: Array, default: () => [] } });
const emit = defineEmits(["changed"]);
const memory = useMemory(), settings = useSettings();
const MAX_GUIDE = 2000, MAX_SKILLS = 20;      // the same as in functions/amen/lib/validate.js
const say = (s, k) => (settings.lang === "ta" && s[k + "Ta"]) || s[k];
const data = ref(null), state = ref("loading"), problem = ref(""), asking = ref(""), note = ref(""), first = ref(null);

async function load() {
  state.value = "loading";
  try { data.value = await request("GET", "/skills"); state.value = data.value.owner ? "owner" : "learner"; }
  catch (e) { state.value = "learner"; if (e.status !== 404) console.error(e); }
}
onMounted(load);

const used = computed(() => size(draft.value?.guide || ""));
const ready = computed(() => draft.value && draft.value.name.trim() && draft.value.guide.trim() && used.value <= MAX_GUIDE && state.value !== "saving");
function edit(s) { problem.value = note.value = asking.value = ""; draft.value = s ? { ...s } : { id: "", name: "", nameTa: "", about: "", aboutTa: "", guide: "", on: true }; nextTick(() => first.value?.focus()); }
function newId(name) {
  const base = name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^[^a-z]+|-+$/g, "").slice(0, 24) || "skill", have = new Set(data.value.skills.map(s => s.id));
  for (let n = 1; ; n++) { const id = n > 1 || base.length < 2 ? `${base}-${n}` : base; if (!have.has(id)) return id; }
}
async function put(change) {
  problem.value = note.value = ""; state.value = "saving";
  let done = false;
  try {
    const r = await change();
    data.value = { owner: true, ...r.doc };
    done = r.saved;
    if (done) { note.value = t("skillSaved"); emit("changed"); } else problem.value = t("skillStale");
  } catch (e) { problem.value = t(e.code === "too_long" ? "skillLong" : "skillFailed"); }
  state.value = "owner"; asking.value = "";
  return done;
}
const save = skills => put(() => request("PUT", "/skills", { base: data.value.updated, skills }));
async function keep() {
  if (!ready.value) return;
  const d = draft.value, list = data.value.skills;
  if (await save(d.id ? list.map(s => (s.id === d.id ? d : s)) : [...list, { ...d, id: newId(d.name) }])) draft.value = null;
}
async function remove() { if (await save(data.value.skills.filter(s => s.id !== draft.value.id))) draft.value = null; }
function shift(i, by) { const list = [...data.value.skills]; [list[i], list[i + by]] = [list[i + by], list[i]]; save(list); }
const turn = (s, on) => save(data.value.skills.map(x => (x.id === s.id ? { ...x, on } : x)));
</script>
<template>
  <p v-if="state === 'loading'" class="quiet" role="status">{{ t("skillsLoading") }}</p>
  <template v-else-if="state === 'learner'">
    <p>{{ t("skillsWhat") }}</p>
    <ul class="skillset">
      <li v-for="s in listed" :key="s.id"><label class="tick"><input type="checkbox" :checked="!memory.off.includes(s.id)" @change="memory.turn(s.id, $event.target.checked)"><span><b>{{ say(s, "name") }}</b><small>{{ say(s, "about") }}</small></span></label></li>
    </ul>
  </template>
  <form v-else-if="draft" class="stack" @submit.prevent="keep">
    <h3>{{ draft.id ? t("skillEdit", { name: draft.name }) : t("skillAdd") }}</h3>
    <div class="two">
      <label>{{ t("skillName") }}<input ref="first" v-model="draft.name" maxlength="40"></label>
      <label lang="ta">{{ t("skillNameTa") }}<input v-model="draft.nameTa" maxlength="60"></label>
      <label>{{ t("skillAbout") }}<input v-model="draft.about" maxlength="90"></label>
      <label lang="ta">{{ t("skillAboutTa") }}<input v-model="draft.aboutTa" maxlength="120"></label>
    </div>
    <label>{{ t("skillGuide") }}<small>{{ t("skillGuideHint") }}</small><textarea v-model="draft.guide" rows="9" :aria-invalid="used > MAX_GUIDE" aria-describedby="guide-used" /></label>
    <p id="guide-used" :class="used > MAX_GUIDE ? 'bad' : 'quiet'">{{ t(used > MAX_GUIDE ? "skillLong" : "skillUsed", { n: Math.round(used / MAX_GUIDE * 100) }) }}</p>
    <label class="tick"><input v-model="draft.on" type="checkbox"><span>{{ t("skillOn") }}</span></label>
    <p v-if="problem" class="bad" role="alert">{{ problem }}</p>
    <div v-if="asking === 'remove'" class="pair"><span class="ask">{{ t("skillRemoveSure", { name: draft.name }) }}</span><button type="button" class="btn quiet" @click="asking = ''">{{ t("cancel") }}</button><button type="button" class="btn danger" @click="remove">{{ t("remove") }}</button></div>
    <div v-else class="pair"><button v-if="draft.id" type="button" class="btn quiet danger first" @click="asking = 'remove'">{{ t("remove") }}</button><button type="button" class="btn quiet" @click="draft = null">{{ t("cancel") }}</button><button class="btn" :disabled="!ready">{{ t("done") }}</button></div>
  </form>
  <template v-else>
    <p>{{ t("skillsOwner") }}</p>
    <p v-if="!data.skills.some(s => s.on)" class="notice bad" role="status">{{ t(data.skills.length ? "skillsNoneOn" : "skillsNone") }}</p>
    <p v-if="problem" class="bad" role="alert">{{ problem }}</p><p v-else-if="note" class="quiet" role="status">{{ note }}</p>
    <ul class="skillset owner" :aria-busy="state === 'saving'">
      <li v-for="(s, i) in data.skills" :key="s.id" :class="{ off: !s.on }">
        <input type="checkbox" :checked="s.on" :disabled="state === 'saving'" :aria-label="t('skillOnName', { name: say(s, 'name') })" @change="turn(s, $event.target.checked)">
        <button type="button" class="skillname" @click="edit(s)"><b>{{ say(s, "name") }}</b><small>{{ s.on ? say(s, "about") : t("skillOffAll") }}</small></button>
        <button type="button" class="iconbtn" :disabled="!i || state === 'saving'" :aria-label="t('skillUp', { name: say(s, 'name') })" @click="shift(i, -1)"><Ic n="chevron" class="up" /></button>
        <button type="button" class="iconbtn" :disabled="i === data.skills.length - 1 || state === 'saving'" :aria-label="t('skillDown', { name: say(s, 'name') })" @click="shift(i, 1)"><Ic n="chevron" /></button>
        <button type="button" class="iconbtn" :aria-label="t('skillEdit', { name: say(s, 'name') })" :title="t('edit')" @click="edit(s)"><Ic n="edit" /></button>
      </li>
    </ul>
    <button type="button" class="btn" :disabled="data.skills.length >= MAX_SKILLS || state === 'saving'" @click="edit(null)"><Ic n="plus" />{{ t("skillAdd") }}</button>
    <template v-if="!data.original">
      <button v-if="asking !== 'restore'" type="button" class="btn quiet" @click="asking = 'restore'">{{ t("skillsRestore") }}</button>
      <div v-else class="pair"><span class="ask">{{ t("skillsRestoreSure") }}</span><button type="button" class="btn quiet" @click="asking = ''">{{ t("cancel") }}</button><button type="button" class="btn danger" @click="put(() => request('DELETE', '/skills'))">{{ t("skillsRestore") }}</button></div>
    </template>
  </template>
</template>
