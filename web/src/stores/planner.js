/* The learner's study plan: sessions and exams, in their account with a copy in this browser. While the site is open it
   also says when a session's time has come. */
import { defineStore } from "pinia";
import { ref, computed } from "vue";
import { account } from "../account.js";
import { useSettings } from "./settings.js";
import { useProgress } from "./progress.js";
import { synced, newId } from "../lib/synced.js";
import { dayOf, dateOf, plus, onDay } from "../lib/days.js";

const MAX_PLANS = 100;      // the same as in functions/amen/lib/validate.js
export const MAX_PLAN = 80;
const SHOWN = "thozhan-reminded", LATE = 30 * 60000;

export const usePlanner = defineStore("planner", () => {
  const settings = useSettings(), progress = useProgress(), plans = ref([]), now = ref(new Date());
  const doc = synced({ name: "thozhan-plan-v1", path: "/planner", field: "plans", items: plans, age: () => settings.age });
  const today = computed(() => dayOf(now.value)), full = computed(() => plans.value.length >= MAX_PLANS);
  setInterval(() => { now.value = new Date(); }, 20000);
  document.addEventListener("visibilitychange", () => { if (!document.hidden) now.value = new Date(); });
  const left = computed(() => onDay(plans.value, today.value).filter(e => !e.done).length);

  const tidyUp = p => ({ title: p.title.replace(/\s+/g, " ").trim().slice(0, MAX_PLAN), kind: p.kind, day: p.day, time: p.time || "", repeat: p.kind === "exam" ? "" : p.repeat || "" });
  /** Adds a plan, or changes the one with this id. */
  function put(p, id = "") {
    const have = plans.value.find(x => x.id === id);
    if (have) Object.assign(have, tidyUp(p), { at: Date.now() });
    else { if (full.value) return false; old(); plans.value.push({ id: newId(), ...tidyUp(p), done: [], at: Date.now() }); }
    doc.touch();
    return true;
  }
  /* what is over for a month is not kept */
  function old() { const before = plus(today.value, -30); plans.value = plans.value.filter(p => p.repeat || p.day >= before); }
  const ended = ref(null);      // the session just marked as done, for the learner's hooks
  function tick(id, day, on) { const p = plans.value.find(x => x.id === id); if (!p || p.done.includes(day) === on) return; progress.count("s", on ? 1 : -1, p.title); if (on) ended.value = { title: p.title, kind: p.kind, at: Date.now() }; p.done = [...p.done.filter(d => d !== day), ...(on ? [day] : [])].sort().slice(-40); p.at = Date.now(); doc.touch(); }
  function remove(id) { plans.value = plans.value.filter(p => p.id !== id); doc.touch(); }

  /* the session whose time has come: from its minute until half an hour later, unless it was put away */
  const put_away = ref([]);
  try { put_away.value = JSON.parse(localStorage.getItem(SHOWN)) || []; } catch { /* none, or storage blocked */ }
  const mark = e => e.plan.id + "|" + e.day + "|" + e.plan.time;
  const due = computed(() => (account.user ? onDay(plans.value, today.value).find(e => { const late = now.value - dateOf(e.day, e.plan.time); return e.plan.time && !e.done && late >= 0 && late < LATE && !put_away.value.includes(mark(e)); }) : null) || null);
  function putAway(e) { put_away.value = [...put_away.value, mark(e)].slice(-30); try { localStorage.setItem(SHOWN, JSON.stringify(put_away.value)); } catch { /* storage blocked */ } }

  return { ended, plans, today, now, left, full, due, putAway, put, tick, remove, saved: doc.saved, load: doc.load, flush: doc.flush, leave: doc.leave, forget: doc.forget };
});
