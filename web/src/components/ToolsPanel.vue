<script setup>
/* Everything a learner can turn on or off, as cards: what Amen uses, what the site is connected to, and what they added
   under Customize. Details opens the page where each is set up. */
import { computed, onMounted, ref } from "vue";
import Ic from "./Ic.vue";
import SideIcon from "./SideIcon.vue";
import { request } from "../api.js";
import { canRecord } from "../lib/voice.js";
import { useCustomize } from "../stores/customize.js";
import { useMemory } from "../stores/memory.js";
import { useSettings } from "../stores/settings.js";
import { t } from "../i18n.js";
const props = defineProps({ can: { type: Object, default: null } });
const emit = defineEmits(["page"]);
const mine = useCustomize(), memory = useMemory(), settings = useSettings();
const show = ref("all"), find = ref(""), sure = ref(""), busy = ref(false), failed = ref(false), feed = ref(null);
/* the calendar is on when it has a private address; turning it off makes that address stop */
async function calendar(method) {
  busy.value = true; failed.value = false; sure.value = "";
  try { feed.value = !!(await request(method, "/calendar", method === "POST" ? { age: "adult", tz: Intl.DateTimeFormat().resolvedOptions().timeZone } : undefined)).key; } catch { failed.value = true; }
  busy.value = false;
}
onMounted(() => { if (props.can?.extensions) calendar("GET"); });

const ICON = { skill: "skill", hook: "hook", plugin: "customize", server: "extensions" };
const own = computed(() => mine.items.map(x => (x.kind === "lib" ? { ...mine.library.find(l => l.id === x.id), id: x.id, on: x.on, lib: true } : x)).filter(x => ICON[x.kind]).sort((a, b) => a.name.localeCompare(b.name)));
/* on: true, false, or null for what has no switch */
const groups = computed(() => [
  { id: "amen", tools: [
    props.can?.memory && { id: "memory", icon: "memory", name: t("memory"), words: t("toolMemory"), on: memory.on, turn: v => memory.use(v), to: "memory" },
    props.can?.voice && canRecord() && { id: "voice", line: "mic", name: t("voiceType"), words: t("toolVoice"), on: settings.voiceOn, turn: v => settings.setVoiceOn(v), to: "settings/looks" },
    props.can?.skills?.length && { id: "skills", icon: "skill", name: t("cuSite"), words: t("skillsRow"), on: null, to: "skills" }] },
  { id: "links", tools: props.can?.extensions ? [
    { id: "calendar", icon: "planner", name: t("extCal"), words: t("toolCalendar"), on: feed.value, turn: v => { if (v) calendar("POST"); else sure.value = "calendar"; }, to: "extensions" },
    { id: "github", line: "code", name: "GitHub", words: t("toolGithub"), on: null, to: "extensions" }] : [] },
  { id: "own", tools: props.can?.custom ? own.value.map(x => ({ id: x.id, icon: ICON[x.kind], name: x.name, tag: t(x.kind + "1"), words: x.about, on: x.on, turn: v => mine.turn(x.id, v), to: "customize", remove: x.lib ? "cuStop" : "remove", drop: () => mine.remove(x.id) })) : [] }
].map(g => ({ ...g, tools: g.tools.filter(Boolean) })));
const seen = computed(() => { const q = find.value.trim().toLocaleLowerCase(); return groups.value.map(g => ({ ...g, tools: g.tools.filter(x => (show.value === "all" || x.on === (show.value === "on")) && (!q || (x.name + " " + (x.words || "")).toLocaleLowerCase().includes(q))) })).filter(g => g.tools.length); });
</script>
<template>
  <div class="toolbar">
    <div class="speaks" v-radios role="radiogroup" :aria-label="t('actShow')"><button v-for="k in ['all', 'on', 'off']" :key="k" type="button" role="radio" :aria-checked="show === k" @click="show = k">{{ t(k === "all" ? "actg_all" : k === "on" ? "toolOn" : "toolOff") }}</button></div>
    <label class="find"><Ic n="search" /><input v-model="find" type="search" :placeholder="t('toolFind')" :aria-label="t('toolFind')"></label>
  </div>
  <p v-if="failed" class="bad" role="alert">{{ t("extFailed") }}</p>
  <p v-if="!seen.length" class="quiet" role="status">{{ t("toolNone") }}</p>
  <section v-for="g in seen" :key="g.id" class="toolset">
    <h3>{{ t("toolg_" + g.id) }}</h3><p class="quiet">{{ t("toolgw_" + g.id) }}</p>
    <ul class="tools">
      <li v-for="x in g.tools" :key="x.id" class="tool">
        <div class="toolwhat"><span class="tile"><Ic v-if="x.line" :n="x.line" /><SideIcon v-else :n="x.icon" /></span><div><h4>{{ x.name }} <small v-if="x.tag">{{ x.tag }}</small></h4><p v-if="x.words">{{ x.words }}</p></div></div>
        <div v-if="sure === x.id" class="toolfoot ask"><span class="quiet">{{ t(x.id === "calendar" ? "extSure" : "planDelete") }}</span><button type="button" class="btn quiet small" @click="sure = ''">{{ t("cancel") }}</button><button type="button" class="btn danger small" :disabled="busy" @click="x.id === 'calendar' ? calendar('DELETE') : (x.drop(), (sure = ''))">{{ t(x.id === "calendar" ? "extOff" : x.remove) }}</button></div>
        <div v-else class="toolfoot">
          <button type="button" class="btn quiet small" :aria-label="t('toolDetailsOf', { name: x.name })" @click="emit('page', x.to)">{{ t("toolDetails") }}</button>
          <button v-if="x.remove" type="button" class="btn quiet small danger" @click="x.remove === 'cuStop' ? x.drop() : (sure = x.id)">{{ t(x.remove) }}</button>
          <button v-if="x.on !== null" type="button" class="switch" role="switch" :aria-checked="x.on" :aria-label="t('cuUseIt', { name: x.name })" :disabled="busy && x.id === 'calendar'" @click="x.turn(!x.on)"><i aria-hidden="true" /></button>
          <span v-else-if="x.id !== 'calendar'" class="always quiet">{{ t("toolAlways") }}</span>
        </div>
      </li>
    </ul>
  </section>
  <section v-if="can?.custom && !own.length && show === 'all' && !find" class="toolset"><h3>{{ t("toolg_own") }}</h3><p class="quiet">{{ t("toolgw_own") }}</p><button type="button" class="btn quiet" @click="emit('page', 'customize')"><Ic n="plus" />{{ t("toolAdd") }}</button></section>
</template>
