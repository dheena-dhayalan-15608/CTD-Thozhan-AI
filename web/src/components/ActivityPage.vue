<script setup>
/* What happened in the learner's account, and when: written by Amen's server as it happens, and no
   page or route edits it. It holds no words of theirs. The name of a chat comes from the list of chats in this browser. */
import { computed, onMounted, ref } from "vue";
import Ic from "./Ic.vue";
import SideIcon from "./SideIcon.vue";
import { request } from "../api.js";
import { useChats } from "../stores/chats.js";
import { useSettings } from "../stores/settings.js";
import { useMemory } from "../stores/memory.js";
import { useNotebook } from "../stores/notebook.js";
import { usePlanner } from "../stores/planner.js";
import { useProgress } from "../stores/progress.js";
import { GROUPS, byDay, inWords } from "../lib/activity.js";
import { t } from "../i18n.js";
const emit = defineEmits(["open"]);
const chats = useChats(), settings = useSettings(), memory = useMemory(), rest = [useNotebook(), usePlanner(), useProgress()];
const items = ref(null), failed = ref(false), group = ref("all"), some = ref(60);
/* what is still only in this browser is sent first, so that the last few minutes are there too */
async function load() {
  failed.value = false;
  try { await Promise.all([chats.flush(), memory.flush(), ...rest.map(r => r.flush())]); items.value = (await request("GET", "/activity")).items; } catch { failed.value = true; }
}
onMounted(load);
const told = computed(() => (items.value || []).map(e => ({ ...inWords(e), at: e.at })).filter(e => e.title && (group.value === "all" || e.group === group.value)));
const days = computed(() => byDay(told.value.slice(0, some.value)));
const lang = computed(() => (settings.lang === "ta" ? "ta-IN" : "en-IN"));
const time = at => new Intl.DateTimeFormat(lang.value, { hour: "numeric", minute: "2-digit", hour12: true }).format(at);
function dayName(d) {
  const now = new Date(), before = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1);
  return d.toDateString() === now.toDateString() ? t("today") : d.toDateString() === before.toDateString() ? t("yesterday") : new Intl.DateTimeFormat(lang.value, { weekday: "long", day: "numeric", month: "long", ...(d.getFullYear() === now.getFullYear() ? {} : { year: "numeric" }) }).format(d);
}
const chatOf = id => chats.list.find(c => c.id === id);
const LINES = ["mic", "user", "out", "in"];
</script>
<template>
  <p class="quiet">{{ t("actWhat") }}</p>
  <p v-if="failed" class="bad" role="alert">{{ t("actFailed") }} <button type="button" class="linkbtn" @click="load">{{ t("retry") }}</button></p>
  <p v-else-if="!items" class="quiet" role="status">{{ t("actLoading") }}</p>
  <template v-else>
    <div class="speaks" v-radios role="radiogroup" :aria-label="t('actShow')"><button v-for="g in GROUPS" :key="g" type="button" role="radio" :aria-checked="group === g" @click="group = g; some = 60">{{ t("actg_" + g) }}</button></div>
    <p v-if="!told.length" class="quiet" role="status">{{ t("actEmpty") }}</p>
    <section v-for="d in days" :key="d.day.toDateString()" class="chatlist">
      <h3>{{ dayName(d.day) }}</h3>
      <ul>
        <li v-for="(e, i) in d.items" :key="e.at + '-' + i" class="event">
          <Ic v-if="LINES.includes(e.icon)" :n="e.icon" /><SideIcon v-else :n="e.icon" />
          <span><b>{{ e.title }}</b><small><template v-if="e.chat"><button v-if="chatOf(e.chat)" type="button" class="linkbtn" @click="emit('open', e.chat)">{{ chatOf(e.chat).title || t("newChat") }}</button><span v-else>{{ t("actGone") }}</span></template><span v-for="x in e.details" :key="x">{{ x }}</span></small></span>
          <time :datetime="new Date(e.at).toISOString()">{{ time(e.at) }}</time>
        </li>
      </ul>
    </section>
    <button v-if="told.length > some" type="button" class="btn quiet" @click="some += 60">{{ t("actOlder") }}</button>
    <p class="quiet">{{ t("actKept") }}</p>
  </template>
</template>
