/* Skills, hooks and plugins that a learner wrote, and what they use from the library that everybody shares. Their own are
   kept in the account, with a copy in this browser (synced.js). The library comes from Amen's server, where the owner of
   the site approves each thing before anyone else can see it. */
import { defineStore } from "pinia";
import { ref, computed } from "vue";
import { request } from "../api.js";
import { account } from "../account.js";
import { useSettings } from "./settings.js";
import { synced } from "../lib/synced.js";
import { newId, pure, MAX_OWN } from "../lib/custom.js";

const LIBRARY = "thozhan-library-v1";
export const useCustomize = defineStore("customize", () => {
  const settings = useSettings();
  const items = ref([]), library = ref([]), queued = ref(0);
  const doc = synced({ name: "thozhan-custom-v1", path: "/custom", field: "items", items, age: () => settings.age, pause: 5000 });
  const own = computed(() => items.value.filter(x => x.kind !== "lib").sort((a, b) => a.name.localeCompare(b.name)));
  const full = computed(() => own.value.length >= MAX_OWN);
  const used = id => items.value.find(x => x.id === id);
  /* what is on: the learner's own, and the library's that they chose */
  const active = computed(() => (account.user ? items.value.filter(x => x.on).map(x => (x.kind === "lib" ? library.value.find(l => l.id === x.id) : x)).filter(Boolean) : []));
  const skills = computed(() => active.value.flatMap(x => (x.kind === "skill" ? [{ id: x.id, name: x.name, about: x.about }] : x.kind === "plugin" ? x.skills.map((s, i) => ({ id: x.id + "-" + i, name: s.name, about: s.about || x.name })) : [])));
  const hooks = computed(() => active.value.flatMap(x => (x.kind === "hook" ? [x] : x.kind === "plugin" ? x.hooks.map(h => ({ ...h, name: x.name, value: h.then === "skill" && h.value[0] === "#" ? x.id + "-" + h.value[1] : h.value })) : [])));
  const servers = computed(() => active.value.filter(x => x.kind === "server"));
  const prompts = computed(() => active.value.flatMap(x => (x.kind === "plugin" ? x.prompts.map(text => ({ text, name: x.name })) : [])));

  function put(draft) {
    const old = draft.id && used(draft.id);
    if (!old && full.value) return false;
    const next = { ...pure(draft), id: draft.id || newId(), on: old ? old.on : true, at: Date.now(), ...(old?.asked ? { asked: true } : {}) };
    items.value = old ? items.value.map(x => (x === old ? next : x)) : [...items.value, next];
    doc.touch();
    return next;
  }
  function remove(id) { items.value = items.value.filter(x => x.id !== id); doc.touch(); }
  function turn(id, on) { const x = used(id); if (x) { x.on = on; x.at = Date.now(); doc.touch(); } }
  function use(id, on) { if (!on) return remove(id); if (used(id)) turn(id, true); else { items.value.push({ id, kind: "lib", on: true, at: Date.now() }); doc.touch(); } }
  function asked(id, yes) { const x = used(id); if (x) { if (yes) x.asked = true; else delete x.asked; x.at = Date.now(); doc.touch(); } }

  function keep(d) { library.value = d.items || []; queued.value = d.queue ? d.queue.length : d.queued || 0; try { localStorage.setItem(LIBRARY, JSON.stringify(library.value)); } catch { /* storage blocked or full */ } return d; }
  /** all: with what waits, for the Customize page. */
  const read = async all => keep(await request("GET", "/library" + (all ? "?all=1" : "")));
  function load() {
    try { library.value = JSON.parse(localStorage.getItem(LIBRARY)) || []; } catch { library.value = []; }
    return doc.load();
  }
  const forget = () => { doc.forget(); queued.value = 0; };
  return { items, own, full, used, library, queued, skills, hooks, servers, prompts, put, remove, turn, use, asked, read, load, saved: doc.saved, flush: doc.flush, leave: doc.leave, forget };
});
