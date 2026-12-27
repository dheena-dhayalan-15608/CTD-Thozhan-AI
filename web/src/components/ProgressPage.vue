<script setup>
/* Progress: the run of study days, what was done, and the topics. Every number is something the learner did or marked
   themselves; Amen does not judge what they know. */
import { computed, ref } from "vue";
import Ic from "./Ic.vue";
import { useProgress } from "../stores/progress.js";
import { usePlanner } from "../stores/planner.js";
import { useSettings } from "../stores/settings.js";
import { dateOf, niceDay, plus } from "../lib/days.js";
import { useTranslate } from "../stores/translate.js";
import { t } from "../i18n.js";
const emit = defineEmits(["quiz", "page"]);
const book = useProgress(), planner = usePlanner(), settings = useSettings();
const WEEKS = 12, BARS = 8;
const run = computed(() => book.run(planner.today));
const monday = computed(() => plus(planner.today, -((dateOf(planner.today).getDay() + 6) % 7)));
const level = d => { const n = d.q + d.s * 2 + d.n; return n === 0 ? 0 : n < 3 ? 1 : n < 7 ? 2 : 3; };
const grid = computed(() => Array.from({ length: WEEKS * 7 }, (_, i) => { const day = plus(monday.value, i - (WEEKS - 1) * 7); return day > planner.today ? { day, off: true } : { day, ...book.on(day), level: level(book.on(day)) }; }));
const weeks = computed(() => Array.from({ length: BARS }, (_, i) => { const from = plus(monday.value, (i - BARS + 1) * 7); return { from, n: Array.from({ length: 7 }, (_, k) => book.on(plus(from, k)).s).reduce((a, b) => a + b, 0) }; }));
const top = computed(() => Math.max(1, ...weeks.value.map(w => w.n)));
const said = d => t("progDay", { day: niceDay(d.day || d.id, settings.lang, planner.today), q: d.q, s: d.s, n: d.n });
/* a mouse or a finger on a leaf or a bar says what it stands for */
const point = ref(null), bar = ref(null);
const overGrid = e => { const i = e.target.dataset?.i; if (i !== undefined && !grid.value[i].off) point.value = grid.value[i]; };
const overBars = e => { const i = e.target.closest("[data-w]")?.dataset.w; if (i !== undefined) bar.value = weeks.value[i]; };
const weekName = w => t("progWeek", { day: niceDay(w.from, settings.lang, planner.today), n: w.n });
const listed = computed(() => [...book.days].reverse().filter(d => d.q + d.s + d.n > 0).slice(0, 60));

/* the topics of the Scheduler's study sessions, and those added here */
const topics = computed(() => {
  const all = new Map(book.topics.map(x => [x.id, { ...x, kept: true }]));
  for (const p of planner.plans) if (p.kind === "study") { const name = book.tidy(p.title), id = book.idOf(name); if (all.has(id)) all.get(id).kept = false; else all.set(id, { id, name, done: 0, mastered: "" }); }
  return [...all.values()].sort((a, b) => !!a.mastered - !!b.mastered || b.done - a.done || a.name.localeCompare(b.name));
});
const mastered = computed(() => topics.value.filter(x => x.mastered).length);
const draft = ref("");
function add() { if (draft.value.trim() && book.addTopic(draft.value)) draft.value = ""; }
const { tr, was } = useTranslate();
</script>
<template>
  <p class="quiet">{{ t("progWhat") }}</p>
  <dl class="tiles">
    <div class="lead"><dt>{{ t("progStreak") }}</dt><dd>{{ run.now }}</dd><small>{{ t(run.now === 0 ? "progStart" : book.on(planner.today).q + book.on(planner.today).s + book.on(planner.today).n ? "progToday" : "progKeep") }}</small></div>
    <div><dt>{{ t("progBest") }}</dt><dd>{{ run.best }}</dd></div>
    <div><dt>{{ t("progSessions") }}</dt><dd>{{ book.total("s") }}</dd></div>
    <div><dt>{{ t("progMastered") }}</dt><dd>{{ mastered }}</dd></div>
  </dl>
  <div class="charts">
  <section class="chart">
    <h3 id="g-days">{{ t("progDays") }}</h3>
    <div class="grid" role="img" aria-labelledby="g-days" @pointermove="overGrid" @pointerdown="overGrid" @pointerleave="point = null"><i v-for="(d, i) in grid" :key="d.day" :data-i="i" :class="[d.off ? 'off' : 'l' + d.level, { now: d.day === planner.today, on: point?.day === d.day }]" /></div>
    <p class="quiet read"><span>{{ said(point || { day: planner.today, ...book.on(planner.today) }) }}</span><span class="scale" aria-hidden="true">{{ t("progLess") }}<i class="l0" /><i class="l1" /><i class="l2" /><i class="l3" />{{ t("progMore") }}</span></p>
  </section>
  <section class="chart">
    <h3 id="g-weeks">{{ t("progWeeks") }}</h3>
    <div class="bars" role="img" aria-labelledby="g-weeks" @pointermove="overBars" @pointerdown="overBars" @pointerleave="bar = null"><div v-for="(w, i) in weeks" :key="w.from" :data-w="i" :class="{ on: bar?.from === w.from }"><b v-if="w.n && (i === weeks.length - 1 || i === weeks.findIndex(x => x.n === top))">{{ w.n }}</b><i :style="{ height: (w.n / top) * 8.6 + 'rem' }" /></div></div>
    <p class="quiet read"><span>{{ weekName(bar || weeks[weeks.length - 1]) }}</span></p>
  </section>
  </div>
  <details v-if="listed.length" class="aslist"><summary>{{ t("progList") }}</summary><ul><li v-for="d in listed" :key="d.id">{{ said(d) }}</li></ul></details>
  <section class="plans">
    <h3>{{ t("progTopics") }}</h3><p class="quiet topicnote">{{ t("progTopicsWhat") }}</p>
    <ul v-if="topics.length">
      <li v-for="x in topics" :key="x.id" class="plan topic">
        <span class="planname"><b :title="was(x.name)">{{ tr(x.name) }}</b><small>{{ x.mastered ? t("progSince", { day: niceDay(x.mastered, settings.lang, planner.today) }) : t("progTimes", { n: x.done }) }}</small></span>
        <button type="button" class="btn quiet small" @click="emit('quiz', t('progQuiz', { x: x.name }))">{{ t("m_quiz") }}</button>
        <label class="tick mastered"><input type="checkbox" :checked="!!x.mastered" :aria-label="t('progMark', { x: tr(x.name) })" @change="book.master(x.name, $event.target.checked)"><span aria-hidden="true">{{ t("progDone") }}</span></label>
        <button v-if="x.kept" type="button" class="chatmore" :aria-label="t('fileRemove', { name: x.name })" @click="book.removeTopic(x.id)"><Ic n="close" /></button>
      </li>
    </ul>
    <form class="topicadd" @submit.prevent="add"><input v-model="draft" maxlength="80" :placeholder="t('planTopicEg')" :aria-label="t('progAdd')"><button class="btn quiet" :disabled="!draft.trim()">{{ t("progAdd") }}</button></form>
  </section>
</template>
