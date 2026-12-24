/* What a signed-in learner asked Amen to remember: short notes, written only by them, kept in their account with a copy
   in this browser. Changed here and on another device, both sets are kept. The skills a learner turned off for themselves
   (`off`) are kept with the notes. */
import { defineStore } from "pinia";
import { ref, computed } from "vue";
import { request } from "../api.js";
import { account } from "../account.js";
import { mine } from "../lib/mine.js";
import { useSettings } from "./settings.js";
import { size } from "../lib/files.js";

const KEY = "thozhan-memory-v1";
const MAX_NOTES = 10, MAX_SIZE = 3000;      // the same as in functions/amen/lib/validate.js
export const MAX_NOTE = 150;
const newId = () => (crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 12));
const read = key => { try { const d = JSON.parse(localStorage.getItem(key)); return d && Array.isArray(d.notes) ? d : null; } catch { return null; } };
const tidy = text => String(text).replace(/\s+/g, " ").trim().slice(0, MAX_NOTE);

export const useMemory = defineStore("memory", () => {
  const settings = useSettings();
  const notes = ref([]), off = ref([]), on = ref(true), saved = ref(true);
  let at = { updated: 0, base: 0, dirty: false }, timer = 0;
  const key = () => KEY + ":" + account.user.id;
  const used = computed(() => size(notes.value.map(n => n.text).join("\n")));
  const fits = text => notes.value.length < MAX_NOTES && used.value + size(tidy(text)) < MAX_SIZE;
  /** What goes with a question. */
  const active = computed(() => (account.user && on.value ? notes.value.map(n => n.text) : []));

  function save() { if (account.user) try { localStorage.setItem(key(), JSON.stringify({ notes: notes.value, on: on.value, off: off.value, at })); } catch { /* storage blocked or full */ } }
  function touch() { at.updated = Math.max(Date.now(), at.updated + 1); at.dirty = !!account.user; save(); if (at.dirty) { clearTimeout(timer); timer = setTimeout(push, 600); } }

  function load() {
    const d = account.user ? read(key()) : null;
    notes.value = (d?.notes || []).filter(n => n && n.id && n.text);
    on.value = d?.on !== false;
    off.value = d?.off || [];
    at = { updated: 0, base: 0, dirty: false, ...d?.at };
    return account.user ? pull() : undefined;
  }
  function join(doc) {
    const have = new Set(doc.notes.map(n => n.text));
    notes.value = [...doc.notes, ...notes.value.filter(n => !have.has(n.text) && !doc.notes.some(d => d.id === n.id))].slice(0, MAX_NOTES);
    at = { updated: Math.max(Date.now(), doc.updated + 1), base: doc.updated, dirty: true };
  }
  async function pull() {
    const who = account.user.id;
    let doc;
    try { doc = await mine("memory", "/memory"); } catch { return; }
    if (account.user?.id !== who) return;
    if (!doc) { if (notes.value.length || off.value.length) at.dirty = true; }
    else if (at.dirty) { if (doc.updated !== at.base) join(doc); }
    else { notes.value = doc.notes; on.value = doc.on; off.value = doc.off || []; at = { updated: doc.updated, base: doc.updated, dirty: false }; }
    save();
    if (at.dirty) await push();
  }
  async function push() {
    clearTimeout(timer);
    if (!account.user || !at.dirty) return;
    const who = account.user.id, sent = at.updated;
    try {
      const r = await request("PUT", "/memory", { age: settings.age, updated: sent, on: on.value, off: off.value, notes: notes.value });
      if (account.user?.id !== who) return;
      saved.value = true;
      if (r.saved === false) { join(r.doc); save(); return await push(); }
      at.base = sent;
      if (at.updated === sent) at.dirty = false;
      save();
    } catch { saved.value = false; }
  }

  function add(text) { text = tidy(text); if (!text || !fits(text)) return false; if (!notes.value.some(n => n.text === text)) { notes.value.push({ id: newId(), text }); touch(); } return true; }
  function change(id, text) { const n = notes.value.find(x => x.id === id); text = tidy(text); if (!n || n.text === text) return; if (!text) return remove(id); n.text = text; touch(); }
  function remove(id) { notes.value = notes.value.filter(n => n.id !== id); touch(); }
  function removeAll() { notes.value = []; touch(); }
  function turn(id, show) { off.value = off.value.filter(x => x !== id); if (!show) off.value.push(id); touch(); }
  function use(v) { on.value = v; touch(); }
  /** "Delete all my chats" empties the learner's rows in the account, and the notes are kept there too: send them again. */
  function again() { if (account.user && (notes.value.length || off.value.length)) { at.dirty = true; touch(); } }
  const flush = () => (at.dirty ? push() : undefined);
  async function leave() { if (!account.user) return; await push(); if (!at.dirty) { try { localStorage.removeItem(key()); } catch { /* storage blocked */ } } }

  /** The account is gone: nothing is sent any more, and this browser's copy goes too. */
  function forget() { clearTimeout(timer); at = { updated: 0, base: 0, dirty: false }; try { localStorage.removeItem(key()); } catch { /* storage blocked */ } notes.value = []; off.value = []; }

  return { notes, on, off, turn, active, saved, fits, load, add, change, remove, removeAll, use, again, flush, leave, forget };
});
