/* The learner's own study notes: written by them, or an answer of Amen's that they kept. Amen does not read these; what
   it reads is in memory.js. They are kept in the account, with a copy in this browser. Changed here and on another
   device, both sets are kept, and of one note the newer text. */
import { defineStore } from "pinia";
import { ref, computed } from "vue";
import { request } from "../api.js";
import { account } from "../account.js";
import { useSettings } from "./settings.js";

const KEY = "thozhan-notes-v1";
const MAX_NOTES = 60, MAX_ALL = 60000;      // the same as in functions/amen/lib/validate.js
export const MAX_TITLE = 100, MAX_TEXT = 20000;
const newId = () => (crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 12));
const read = key => { try { const d = JSON.parse(localStorage.getItem(key)); return d && Array.isArray(d.notes) ? d : null; } catch { return null; } };
const size = list => JSON.stringify(list).length;

export const useNotebook = defineStore("notebook", () => {
  const settings = useSettings();
  const notes = ref([]), saved = ref(true);
  let at = { updated: 0, base: 0, dirty: false }, timer = 0;
  const key = () => KEY + ":" + account.user.id;
  const sorted = computed(() => [...notes.value].sort((a, b) => b.at - a.at));
  const full = computed(() => notes.value.length >= MAX_NOTES || size(notes.value) > MAX_ALL - 300);

  function save() { if (account.user) try { localStorage.setItem(key(), JSON.stringify({ notes: notes.value, at })); } catch { /* storage blocked or full */ } }
  /* each save writes the whole notebook, and Zoho's free plan counts writes: wait for a pause */
  function touch() { at.updated = Math.max(Date.now(), at.updated + 1); at.dirty = !!account.user; save(); clearTimeout(timer); if (at.dirty) timer = setTimeout(push, 20000); }
  const flush = () => (account.user && at.dirty ? push() : undefined);
  document.addEventListener("visibilitychange", () => { if (document.hidden) flush(); });

  function load() {
    const d = account.user ? read(key()) : null;
    notes.value = (d?.notes || []).filter(n => n && n.id);
    at = { updated: 0, base: 0, dirty: false, ...d?.at };
    return account.user ? pull() : undefined;
  }
  function join(doc) {
    const mine = new Map(notes.value.map(n => [n.id, n]));
    const both = doc.notes.map(n => { const m = mine.get(n.id); mine.delete(n.id); return m && m.at > n.at ? m : n; });
    notes.value = [...both, ...mine.values()];
    at = { updated: Math.max(Date.now(), doc.updated + 1), base: doc.updated, dirty: true };
  }
  async function pull() {
    const who = account.user.id;
    let doc;
    try { doc = (await request("GET", "/notes")).saved; } catch { return; }
    if (account.user?.id !== who) return;
    if (!doc) { if (notes.value.length) at.dirty = true; }
    else if (at.dirty) { if (doc.updated !== at.base) join(doc); }
    else { notes.value = doc.notes; at = { updated: doc.updated, base: doc.updated, dirty: false }; }
    save();
    if (at.dirty) await push();
  }
  let pushing = null;
  function push() { return (pushing ||= send().finally(() => { pushing = null; })); }
  async function send() {
    clearTimeout(timer);
    if (!account.user || !at.dirty) return;
    const who = account.user.id;
    for (let i = 0; i < 3 && at.dirty; i++) {
      const sent = at.updated;
      try {
        const r = await request("PUT", "/notes", { age: settings.age, updated: sent, notes: notes.value.filter(n => n.title.trim() || n.text.trim()) });
        if (account.user?.id !== who) return;
        saved.value = true;
        if (r.saved === false) { join(r.doc); save(); continue; }
        at.base = sent;
        if (at.updated === sent) at.dirty = false; else { timer = setTimeout(push, 20000); }
        save();
        return;
      } catch { saved.value = false; return; }
    }
  }

  /** Returns the new note's id, or "" when there is no room. */
  function add(title = "", text = "") {
    const n = { id: newId(), title: title.trim().slice(0, MAX_TITLE), text: text.slice(0, MAX_TEXT), at: Date.now() };
    if (notes.value.length >= MAX_NOTES || size([...notes.value, n]) > MAX_ALL) return "";
    notes.value.push(n);
    if (n.title || n.text) touch();
    return n.id;
  }
  /** False when the change does not fit; the note is then as it was. */
  function change(id, part) {
    const n = notes.value.find(x => x.id === id);
    if (!n) return false;
    const next = { ...n, ...part, at: Date.now() };
    if (next.title === n.title && next.text === n.text) return true;
    if (next.text.length > n.text.length && size(notes.value) - size([n]) + size([next]) > MAX_ALL) return false;
    Object.assign(n, next); touch();
    return true;
  }
  function remove(id) { const n = notes.value.find(x => x.id === id); notes.value = notes.value.filter(x => x.id !== id); if (n && (n.title || n.text)) touch(); }
  /** A note that was opened and left empty is not kept. */
  function tidy() { notes.value = notes.value.filter(n => n.title.trim() || n.text.trim()); }
  const clear = () => { try { localStorage.removeItem(key()); } catch { /* storage blocked */ } };
  async function leave() { if (!account.user) return; await push(); if (!at.dirty) clear(); }
  /** The account is gone: nothing is sent any more, and this browser's copy goes too. */
  function forget() { clearTimeout(timer); at = { updated: 0, base: 0, dirty: false }; clear(); notes.value = []; }

  return { notes, sorted, full, saved, load, add, change, remove, tidy, flush, leave, forget };
});
