/* What the learner has done: how many questions, sessions and notes on each day, and the topics they work on. Only
   numbers and topic names, never what was asked. Kept in the account like the notes (synced.js), but sent less often. */
import { defineStore } from "pinia";
import { ref, computed } from "vue";
import { account } from "../account.js";
import { useSettings } from "./settings.js";
import { synced } from "../lib/synced.js";
import { dayOf, dateOf, daysTo, plus } from "../lib/days.js";

const DAYS = 370, MAX_TOPICS = 100;      // MAX_TOPICS as in functions/amen/lib/validate.js
const isDay = id => /^\d{4}-/.test(id), max = Math.max;
/* the same topic has the same id on every device */
const idOf = name => { let a = 5381, b = 52711; for (const c of name.toLocaleLowerCase()) { const n = c.codePointAt(0); a = (a * 33) ^ n; b = (b * 31) ^ n; } return "t-" + (a >>> 0).toString(36) + (b >>> 0).toString(36); };
const tidy = name => name.replace(/\s+/g, " ").trim().slice(0, 80);

/** Longest run of days, and the one that is still going: it counts until a whole day is missed. */
export function streaks(days, today) {
  const on = [...new Set(days)].sort();
  let best = 0, run = 0, last = "";
  for (const d of on) { run = last && daysTo(last, d) === 1 ? run + 1 : 1; best = max(best, run); last = d; }
  return { best, now: last && daysTo(last, today) <= 1 && last <= today ? run : 0 };
}

export const useProgress = defineStore("progress", () => {
  const settings = useSettings(), items = ref([]);
  /* Both devices counted some of the day: the larger number is kept. Of a topic, the newer choice. */
  const merge = (a, b) => (a.name ? { ...(a.at > b.at ? a : b), done: max(a.done, b.done) } : { id: a.id, q: max(a.q, b.q), s: max(a.s, b.s), n: max(a.n, b.n), ...(a.id === "sum" ? { best: max(a.best, b.best) } : {}) });
  const doc = synced({ name: "thozhan-progress-v1", path: "/progress", field: "items", items, age: () => settings.age, merge, pause: 300000 });
  const days = computed(() => items.value.filter(x => isDay(x.id)).sort((a, b) => a.id.localeCompare(b.id)));
  const past = computed(() => items.value.find(x => x.id === "sum") || { best: 0, q: 0, s: 0, n: 0 });
  const on = day => days.value.find(d => d.id === day) || { id: day, q: 0, s: 0, n: 0 };
  const total = k => past.value[k] + days.value.reduce((n, d) => n + d[k], 0);
  const topics = computed(() => items.value.filter(x => x.name));
  const run = today => { const r = streaks(days.value.filter(d => d.q + d.s + d.n > 0).map(d => d.id), today); return { now: r.now, best: max(r.best, past.value.best) }; };

  /** One more (or one less) of "q" questions, "s" sessions or "n" notes today. */
  function count(kind, by = 1, topic = "") {
    if (!account.user) return;
    const today = dayOf(new Date());
    let d = items.value.find(x => x.id === today);
    if (!d) { fold(today); items.value.push({ id: today, q: 0, s: 0, n: 0 }); d = items.value[items.value.length - 1]; }
    d[kind] = max(0, d[kind] + by);
    if (topic) { const t = entry(topic); if (t) { t.done = max(0, t.done + by); t.at = Date.now(); } }
    doc.touch();
  }
  /* days older than a year become part of the totals */
  function fold(today) {
    const before = plus(today, -DAYS), old = days.value.filter(d => d.id < before);
    if (old.length < 30) return;
    const best = run(today).best, sum = { id: "sum", best, ...Object.fromEntries(["q", "s", "n"].map(k => [k, past.value[k] + old.reduce((n, d) => n + d[k], 0)])) };
    items.value = [sum, ...items.value.filter(x => x.id !== "sum" && !old.includes(x))];
  }
  function entry(name) {
    name = tidy(name);
    const id = idOf(name), have = items.value.find(x => x.id === id);
    if (have || !name || topics.value.length >= MAX_TOPICS) return have;
    items.value.push({ id, name, done: 0, mastered: "", at: Date.now() });
    return items.value[items.value.length - 1];
  }
  function addTopic(name) { const t = entry(name); if (t) doc.touch(); return !!t; }
  function master(name, yes) { const t = entry(name); if (t) { t.mastered = yes ? dayOf(new Date()) : ""; t.at = Date.now(); doc.touch(); } }
  function removeTopic(id) { items.value = items.value.filter(x => x.id !== id); doc.touch(); }

  return { days, topics, on, total, run, count, addTopic, master, removeTopic, idOf, tidy, dateOf, saved: doc.saved, load: doc.load, flush: doc.flush, leave: doc.leave, forget: doc.forget };
});
