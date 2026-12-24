<script setup>
/* Writing or changing one skill, hook or plugin, or suggesting a server. A plugin is put together from what the learner
   already has. */
import { computed, nextTick, onMounted, ref } from "vue";
import { MODES } from "../config.js";
import { size } from "../lib/files.js";
import { HOOKS, MAX_GUIDE, MAX_PART, MAX_PROMPT, MAX_PROMPTS, wrong } from "../lib/custom.js";
import { t } from "../i18n.js";
const props = defineProps({ draft: { type: Object, required: true }, own: { type: Array, default: () => [] }, skills: { type: Array, default: () => [] }, busy: Boolean, trouble: { type: String, default: "" } });
const emit = defineEmits(["save", "cancel"]);
const d = ref(JSON.parse(JSON.stringify(props.draft))), first = ref(null), said = ref("");
onMounted(() => nextTick(() => first.value?.focus()));
const used = computed(() => size(d.value.guide || ""));

const thens = computed(() => HOOKS[d.value.when]);
function moment() { if (!thens.value.includes(d.value.then)) { d.value.then = thens.value[0]; action(); } }
function action() { d.value.value = d.value.then === "mode" ? "guide" : d.value.then === "skill" ? props.skills[0]?.id || "" : ""; }

/* a plugin: what it has already, then the learner's others. The key keeps two of the same name apart. */
const parts = props.draft.kind !== "plugin" ? [] : [
  ...props.draft.skills.map((s, i) => ({ key: "#" + i, kind: "skill", x: s })), ...props.draft.hooks.map((h, i) => ({ key: "h" + i, kind: "hook", x: { ...h, name: t("hk_" + h.when) } })),
  ...props.own.filter(x => ["skill", "hook"].includes(x.kind) && !(x.kind === "skill" && props.draft.skills.some(s => s.name === x.name))).map(x => ({ key: x.id, kind: x.kind, x }))];
const chosen = ref(parts.filter(p => /^[#h]\d/.test(p.key)).map(p => p.key)), asks = ref((props.draft.prompts || []).join("\n"));
function together() {
  const all = kind => parts.filter(p => p.kind === kind && chosen.value.includes(p.key)), skills = all("skill"), at = id => skills.findIndex(p => p.key === id);
  const hooks = all("hook").map(({ x }) => ({ when: x.when, then: x.then, value: x.then === "skill" && /^(#|my-|lib-)/.test(x.value) ? (at(x.value) < 0 ? null : "#" + at(x.value)) : x.value }));
  if (hooks.some(h => h.value === null)) return "cuHookNeeds";
  if (skills.length > MAX_PART || hooks.length > MAX_PART) return "cuTooMany";
  Object.assign(d.value, { skills: skills.map(p => p.x), hooks, prompts: asks.value.split("\n").map(s => s.trim()).filter(Boolean).slice(0, MAX_PROMPTS) });
  return "";
}
function save() { const bad = (d.value.kind === "plugin" && together()) || wrong(d.value); said.value = bad ? t(bad) : ""; if (!bad) emit("save", d.value); }
</script>
<template>
  <form class="stack" @submit.prevent="save">
    <h3>{{ t(d.id ? "cuEdit" : "cuNew_" + d.kind, { name: draft.name }) }}</h3>
    <p class="quiet">{{ t("cuWhat_" + d.kind) }}</p>
    <div class="two">
      <label>{{ t("skillName") }}<input ref="first" v-model="d.name" maxlength="40"></label>
      <label>{{ t("skillAbout") }}<input v-model="d.about" maxlength="120"></label>
    </div>
    <template v-if="d.kind === 'skill'">
      <label>{{ t("skillGuide") }}<small>{{ t("cuGuideHint") }}</small><textarea v-model="d.guide" rows="9" :aria-invalid="used > MAX_GUIDE" aria-describedby="guide-used" /></label>
      <p id="guide-used" :class="used > MAX_GUIDE ? 'bad' : 'quiet'">{{ t(used > MAX_GUIDE ? "skillLong" : "skillUsed", { n: Math.round(used / MAX_GUIDE * 100) }) }}</p>
    </template>
    <div v-else-if="d.kind === 'hook'" class="two">
      <label>{{ t("hkWhen") }}<select v-model="d.when" @change="moment"><option v-for="w in Object.keys(HOOKS)" :key="w" :value="w">{{ t("hk_" + w) }}</option></select></label>
      <label>{{ t("hkThen") }}<select v-model="d.then" @change="action"><option v-for="a in thens" :key="a" :value="a">{{ t("hkDo_" + a) }}</option></select></label>
      <label v-if="d.then === 'mode'">{{ t("mode") }}<select v-model="d.value"><option v-for="m in MODES" :key="m" :value="m">{{ t("m_" + m) }}</option></select></label>
      <label v-else-if="d.then === 'skill'">{{ t("hkWhich") }}<select v-model="d.value"><option v-for="s in skills" :key="s.id" :value="s.id">{{ s.name }}</option></select></label>
      <label v-else-if="d.then === 'ask'" class="whole">{{ t("hkWords") }}<small>{{ t(d.when === "done" ? "hkWordsTopic" : "hkWordsHint") }}</small><input v-model="d.value" :maxlength="MAX_PROMPT"></label>
    </div>
    <template v-else-if="d.kind === 'plugin'">
      <fieldset v-if="parts.length" class="parts"><legend>{{ t("cuInside") }}</legend>
        <label v-for="p in parts" :key="p.key" class="tick"><input v-model="chosen" type="checkbox" :value="p.key"><span>{{ p.x.name }} <small>{{ t(p.kind === "skill" ? "skill1" : "hook1") }}</small></span></label></fieldset>
      <p v-else class="quiet">{{ t("cuNoParts") }}</p>
      <label>{{ t("cuPrompts") }}<small>{{ t("cuPromptsHint") }}</small><textarea v-model="asks" rows="4" /></label>
    </template>
    <label v-else>{{ t("cuUrl") }}<small>{{ t("cuUrlHint") }}</small><input v-model="d.url" type="url" inputmode="url" autocapitalize="off" spellcheck="false" maxlength="300" placeholder="https://example.com/mcp"></label>
    <p v-if="said || trouble" class="bad" role="alert">{{ said || trouble }}</p>
    <div class="pair"><button type="button" class="btn quiet" @click="emit('cancel')">{{ t("cancel") }}</button><button class="btn" :disabled="busy">{{ t(d.kind === "server" ? "cuSuggest" : "done") }}</button></div>
  </form>
</template>
