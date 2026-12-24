/* The learner's own study notes: written by them, or an answer of Amen's that they kept. Amen does not read these; what
   it reads is in memory.js. They are kept in the account, with a copy in this browser (synced.js). */
import { defineStore } from "pinia";
import { ref, computed } from "vue";
import { useSettings } from "./settings.js";
import { useProgress } from "./progress.js";
import { synced, newId } from "../lib/synced.js";

const MAX_NOTES = 60, MAX_ALL = 60000;      // the same as in functions/amen/lib/validate.js
export const MAX_TITLE = 100, MAX_TEXT = 20000;
const size = list => JSON.stringify(list).length;

export const useNotebook = defineStore("notebook", () => {
  const settings = useSettings(), progress = useProgress();
  const notes = ref([]);
  const doc = synced({ name: "thozhan-notes-v1", path: "/notes", field: "notes", items: notes, age: () => settings.age, pack: list => list.filter(n => n.title.trim() || n.text.trim()) });
  const sorted = computed(() => [...notes.value].sort((a, b) => b.at - a.at));
  const full = computed(() => notes.value.length >= MAX_NOTES || size(notes.value) > MAX_ALL - 300);

  /** Returns the new note's id, or "" when there is no room. */
  function add(title = "", text = "") {
    const n = { id: newId(), title: title.trim().slice(0, MAX_TITLE), text: text.slice(0, MAX_TEXT), at: Date.now() };
    if (notes.value.length >= MAX_NOTES || size([...notes.value, n]) > MAX_ALL) return "";
    notes.value.push(n);
    if (n.title || n.text) { doc.touch(); progress.count("n"); }
    return n.id;
  }
  /** False when the change does not fit; the note is then as it was. */
  function change(id, part) {
    const n = notes.value.find(x => x.id === id);
    if (!n) return false;
    const next = { ...n, ...part, at: Date.now() };
    if (next.title === n.title && next.text === n.text) return true;
    if (next.text.length > n.text.length && size(notes.value) - size([n]) + size([next]) > MAX_ALL) return false;
    if (!n.title && !n.text) progress.count("n");
    Object.assign(n, next); doc.touch();
    return true;
  }
  function remove(id) { const n = notes.value.find(x => x.id === id); notes.value = notes.value.filter(x => x.id !== id); if (n && (n.title || n.text)) doc.touch(); }
  /** A note that was opened and left empty is not kept. */
  function tidy() { notes.value = notes.value.filter(n => n.title.trim() || n.text.trim()); }

  return { notes, sorted, full, add, change, remove, tidy, saved: doc.saved, load: doc.load, flush: doc.flush, leave: doc.leave, forget: doc.forget };
});
