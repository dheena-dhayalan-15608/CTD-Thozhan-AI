/* A list that belongs to a signed-in learner (their notes, their study plan): in this browser at once, and in their
   account after a pause, because each save writes the whole list and Zoho's free plan counts writes. Changed here and on
   another device, both sets are kept, and of one entry the newer (`at`), or what
   `merge(mine, theirs)` makes of the two. `items` is a ref; `pack` picks what is sent; `pause` is the wait in ms. */
import { ref } from "vue";
import { request } from "../api.js";
import { account } from "../account.js";
import { mine as fromAccount } from "./mine.js";

export const newId = () => (crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 12));

export function synced({ name, path, field, items, age, pack = list => list, merge = (a, b) => (a.at > b.at ? a : b), pause = 20000 }) {
  const saved = ref(true), key = () => name + ":" + account.user.id, fresh = () => ({ updated: 0, base: 0, dirty: false });
  let at = fresh(), timer = 0, pushing = null;
  const read = () => { try { const d = JSON.parse(localStorage.getItem(key())); return d && Array.isArray(d[field]) ? d : null; } catch { return null; } };
  const clear = () => { try { localStorage.removeItem(key()); } catch { /* storage blocked */ } };
  function save() { if (account.user) try { localStorage.setItem(key(), JSON.stringify({ [field]: items.value, at })); } catch { /* storage blocked or full */ } }
  function touch() { at.updated = Math.max(Date.now(), at.updated + 1); at.dirty = !!account.user; save(); clearTimeout(timer); if (at.dirty) timer = setTimeout(push, pause); }
  /* a change made while a save is on its way is not left for the next pause */
  async function flush() { for (let i = 0; i < 2 && account.user && at.dirty && saved.value; i++) await push(); if (!saved.value && account.user && at.dirty) await push(); }
  document.addEventListener("visibilitychange", () => { if (document.hidden) flush(); });

  function load() {
    const d = account.user ? read() : null;
    items.value = (d?.[field] || []).filter(n => n && n.id);
    at = { ...fresh(), ...d?.at };
    return account.user ? pull() : undefined;
  }
  function join(doc) {
    const mine = new Map(items.value.map(n => [n.id, n]));
    const both = doc[field].map(n => { const m = mine.get(n.id); mine.delete(n.id); return m ? merge(m, n) : n; });
    items.value = [...both, ...mine.values()];
    at = { updated: Math.max(Date.now(), doc.updated + 1), base: doc.updated, dirty: true };
  }
  async function pull() {
    const who = account.user.id;
    let doc;
    try { doc = await fromAccount(path.slice(1), path); } catch { return; }
    if (account.user?.id !== who) return;
    if (!doc) { if (items.value.length) at.dirty = true; }
    else if (at.dirty) { if (doc.updated !== at.base) join(doc); }
    else { items.value = doc[field]; at = { updated: doc.updated, base: doc.updated, dirty: false }; }
    save();
    if (at.dirty) await push();
  }
  function push() { return (pushing ||= send().finally(() => { pushing = null; })); }
  async function send() {
    clearTimeout(timer);
    if (!account.user || !at.dirty) return;
    const who = account.user.id;
    for (let i = 0; i < 3 && at.dirty; i++) {
      const sent = at.updated;
      try {
        const r = await request("PUT", path, { age: age(), updated: sent, [field]: pack(items.value) });
        if (account.user?.id !== who) return;
        saved.value = true;
        if (r.saved === false) { join(r.doc); save(); continue; }
        at.base = sent;
        if (at.updated === sent) at.dirty = false; else timer = setTimeout(push, pause);
        save();
        return;
      } catch { saved.value = false; return; }
    }
  }
  /** Before signing out: send what is left, then clear this browser's copy. */
  async function leave() { if (!account.user) return; await push(); if (!at.dirty) clear(); }
  /** The account is gone: nothing is sent any more, and this browser's copy goes too. */
  function forget() { clearTimeout(timer); at = fresh(); clear(); items.value = []; }
  return { saved, load, touch, flush, leave, forget };
}
