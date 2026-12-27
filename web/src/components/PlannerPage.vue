<script setup>
/* The Scheduler: the learner's study sessions and exams. A week to look at, then what comes next. Start opens a new chat
   with the topic written in the message box; nothing is asked until the learner sends it. */
import { computed, nextTick, onBeforeUnmount, ref } from "vue";
import Ic from "./Ic.vue";
import { usePlanner, MAX_PLAN } from "../stores/planner.js";
import { useSettings } from "../stores/settings.js";
import { ahead, calendarFile, dateOf, daysTo, niceDay, niceTime, onDay, plus } from "../lib/days.js";
import { useTranslate } from "../stores/translate.js";
import { t } from "../i18n.js";
const emit = defineEmits(["start"]);
const book = usePlanner(), settings = useSettings();
const picked = ref(""), form = ref(null), first = ref(null), menu = ref(""), sure = ref("");
const week = computed(() => Array.from({ length: 7 }, (_, i) => { const day = plus(book.today, i), list = onDay(book.plans, day); return { day, n: list.length, left: list.filter(e => !e.done).length, exam: list.some(e => e.plan.kind === "exam") }; }));
const short = day => new Intl.DateTimeFormat(settings.lang === "ta" ? "ta-IN" : "en-IN", { weekday: "short" }).format(dateOf(day));
const exams = computed(() => book.plans.filter(p => p.kind === "exam" && p.day >= book.today).sort((a, b) => a.day.localeCompare(b.day)));
const groups = computed(() => (picked.value ? [{ key: "", list: onDay(book.plans, picked.value) }] : ahead(book.plans.filter(p => p.kind !== "exam"), book.today)));
const until = day => { const n = daysTo(book.today, day); return n === 0 ? t("today") : n === 1 ? t("tomorrow") : t("inDays", { n }); };
const when = e => [e.day === book.today ? "" : niceDay(e.day, settings.lang, book.today), e.plan.time ? niceTime(e.plan.time, settings.lang) : "", e.plan.repeat ? t("rep_" + e.plan.repeat) : ""].filter(Boolean).join(" · ");

function edit(p = null) {
  form.value = p ? { id: p.id, title: p.title, kind: p.kind, day: p.day, time: p.time, repeat: p.repeat } : { id: "", title: "", kind: "study", day: picked.value || book.today, time: "", repeat: "" };
  menu.value = ""; nextTick(() => first.value?.focus());
}
function shut() { form.value = null; nextTick(() => document.querySelector(".newplan")?.focus()); }
function save() { const f = form.value; if (!f.title.trim() || !f.day) return; if (book.put(f, f.id)) { if (picked.value) picked.value = ""; shut(); } }
function drop(p) { book.remove(p.id); sure.value = ""; menu.value = ""; }
function more(id) { menu.value = menu.value === id ? "" : id; sure.value = ""; }
function toCalendar(p) {
  const a = document.createElement("a"), url = URL.createObjectURL(new Blob([calendarFile(p, location.origin + location.pathname)], { type: "text/calendar;charset=utf-8" }));
  a.href = url; a.download = "ctd-study-plan.ics"; document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}
onBeforeUnmount(() => book.flush());
const { tr, was } = useTranslate();
</script>
<template>
  <form v-if="form" class="stack planform" @submit.prevent="save" @keydown.esc.stop="shut">
    <h3>{{ t(form.id ? "planEdit" : "planNew") }}</h3>
    <div class="speaks" v-radios role="radiogroup" :aria-label="t('planKind')"><button v-for="k in ['study', 'exam']" :key="k" type="button" role="radio" :aria-checked="form.kind === k" @click="form.kind = k">{{ t("kind_" + k) }}</button></div>
    <label>{{ t(form.kind === "exam" ? "planExam" : "planTopic") }}<input ref="first" v-model="form.title" :maxlength="MAX_PLAN" :placeholder="t(form.kind === 'exam' ? 'planExamEg' : 'planTopicEg')" required></label>
    <div class="planwhen">
      <label>{{ t("planDay") }}<input v-model="form.day" type="date" :min="form.id ? null : book.today" required></label>
      <label>{{ t("planTime") }}<input v-model="form.time" type="time"></label>
      <label v-if="form.kind === 'study'">{{ t("planRepeat") }}<select v-model="form.repeat"><option value="">{{ t("rep_once") }}</option><option value="daily">{{ t("rep_daily") }}</option><option value="weekly">{{ t("rep_weekly") }}</option></select></label>
    </div>
    <div class="pair"><button type="button" class="btn quiet" @click="shut">{{ t("cancel") }}</button><button class="btn" :disabled="!form.title.trim() || !form.day">{{ t("done") }}</button></div>
  </form>
  <template v-else>
    <p class="quiet">{{ t("planWhat") }} <template v-if="!book.saved">{{ t("notesUnsaved") }}</template></p>
    <div class="week" role="group" :aria-label="t('planWeek')">
      <button v-for="d in week" :key="d.day" type="button" :aria-pressed="picked === d.day" :aria-label="niceDay(d.day, settings.lang) + ', ' + t('planCount', { n: d.n })" @click="picked = picked === d.day ? '' : d.day">
        <span>{{ short(d.day) }}</span><b>{{ Number(d.day.slice(8)) }}</b><i aria-hidden="true"><em v-for="n in Math.min(d.n, 4)" :key="n" :class="{ over: n > d.left, exam: d.exam && n === 1 }" /></i>
      </button>
    </div>
    <button type="button" class="btn newplan newnote" :disabled="book.full" @click="edit()"><Ic n="plus" />{{ picked ? t("planAddOn", { day: niceDay(picked, settings.lang) }) : t("planNew") }}</button>
    <p v-if="book.full" class="bad" role="status">{{ t("planFull") }}</p>
    <section v-if="exams.length && !picked" class="plans"><h3>{{ t("exams") }}</h3><ul>
      <li v-for="p in exams" :key="p.id" class="plan">
        <strong class="until">{{ until(p.day) }}</strong><span class="planname"><b :title="was(p.title)">{{ tr(p.title) }}</b><small>{{ [niceDay(p.day, settings.lang, book.today), p.time && niceTime(p.time, settings.lang)].filter(Boolean).join(" · ") }}</small></span>
        <button type="button" class="btn quiet small" @click="emit('start', t('planRevise', { x: p.title }))">{{ t("planReviseBtn") }}</button><button type="button" class="chatmore" :aria-label="t('chatOptions', { title: tr(p.title) })" :aria-expanded="menu === p.id" @click="more(p.id)"><Ic n="more" /></button>
        <div v-if="menu === p.id" class="planmenu"><template v-if="sure !== p.id"><button type="button" @click="toCalendar(p)"><Ic n="save" />{{ t("planCalendar") }}</button><button type="button" @click="edit(p)"><Ic n="edit" />{{ t("edit") }}</button><button type="button" class="bad" @click="sure = p.id"><Ic n="trash" />{{ t("remove") }}</button></template><template v-else><span>{{ t("planDelete") }}</span><button type="button" @click="sure = ''">{{ t("cancel") }}</button><button type="button" class="bad" @click="drop(p)">{{ t("remove") }}</button></template></div>
      </li></ul></section>
    <p v-if="!book.plans.length" class="quiet">{{ t("planEmpty") }}</p>
    <p v-else-if="picked && !groups[0].list.length" class="quiet" role="status">{{ t("planFree") }}</p>
    <section v-for="g in groups.filter(g => g.list.length)" :key="g.key" class="plans"><h3>{{ g.key ? t(g.key) : niceDay(picked, settings.lang, book.today) }}</h3><ul>
      <li v-for="e in g.list" :key="e.plan.id + e.day" :class="['plan', { done: e.done }]">
        <label v-if="e.plan.kind !== 'exam' && e.day <= book.today" class="plantick"><input type="checkbox" :checked="e.done" :aria-label="t('planDone', { x: tr(e.plan.title) })" @change="book.tick(e.plan.id, e.day, $event.target.checked)"></label>
        <span class="planname"><b :title="was(e.plan.title)">{{ tr(e.plan.title) }}</b><small v-if="when(e)">{{ when(e) }}</small></span>
        <button v-if="!e.done" type="button" class="btn quiet small" @click="emit('start', t(e.plan.kind === 'exam' ? 'planRevise' : 'planTeach', { x: e.plan.title }))">{{ t(e.plan.kind === "exam" ? "planReviseBtn" : "planStart") }}</button><button type="button" class="chatmore" :aria-label="t('chatOptions', { title: tr(e.plan.title) })" :aria-expanded="menu === e.plan.id" @click="more(e.plan.id)"><Ic n="more" /></button>
        <div v-if="menu === e.plan.id" class="planmenu"><template v-if="sure !== e.plan.id"><button type="button" @click="toCalendar(e.plan)"><Ic n="save" />{{ t("planCalendar") }}</button><button type="button" @click="edit(e.plan)"><Ic n="edit" />{{ t("edit") }}</button><button type="button" class="bad" @click="sure = e.plan.id"><Ic n="trash" />{{ t("remove") }}</button></template><template v-else><span>{{ t(e.plan.repeat ? "planDeleteAll" : "planDelete") }}</span><button type="button" @click="sure = ''">{{ t("cancel") }}</button><button type="button" class="bad" @click="drop(e.plan)">{{ t("remove") }}</button></template></div>
      </li></ul></section>
    <p v-if="book.plans.length" class="quiet">{{ t("planRemind") }}</p>
  </template>
</template>
