/* The chats: asking Amen, keeping them in this browser and, for signed-in learners, in their account.
   Every chat is written to the browser first, so nothing is lost when the network is. A chat that still has to
   reach the account is marked `dirty`; deletions still to be passed on are kept in `gone`. */
import { defineStore } from "pinia";
import { ref, computed } from "vue";
import { request, streamChat, ApiError } from "../api.js";
import { account } from "../account.js";
import { useSettings } from "./settings.js";
import { t } from "../i18n.js";

const KEY = "thozhan-chats-v1";
const newId = () => (crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 12) + "-0000");
const read = key => { try { const d = JSON.parse(localStorage.getItem(key)); return d && Array.isArray(d.chats) ? d : null; } catch { return null; } };
const titleOf = text => { const line = text.trim().split("\n")[0].trim(); return line.length > 60 ? line.slice(0, 57).trimEnd() + "…" : line; };

export const useChats = defineStore("chats", () => {
  const settings = useSettings();
  const list = ref([]), gone = ref([]), currentId = ref(""), draftMode = ref("answer"), web = ref(false);   // web: the learner asked for a web search
  const live = ref(null);            // the answer being written: { chatId, stop }
  const left = ref(null), sync = ref(""), full = ref(false), opening = ref(""), openFailed = ref("");
  const owner = computed(() => account.user?.id || "");
  const key = () => (owner.value ? KEY + ":" + owner.value : KEY);

  const current = computed(() => list.value.find(c => c.id === currentId.value) || null);
  const sorted = computed(() => [...list.value].sort((a, b) => b.updated - a.updated));
  const mode = computed({ get: () => current.value?.mode || draftMode.value, set: m => { if (current.value) { current.value.mode = m; touch(current.value); } else draftMode.value = m; } });
  const guestChats = ref(0);

  function save() {
    try {
      localStorage.setItem(key(), JSON.stringify({ chats: list.value, gone: gone.value }));
      full.value = false;
    } catch (e) { full.value = e?.name === "QuotaExceededError"; }
  }
  function touch(chat) { chat.updated = Math.max(Date.now(), chat.updated + 1); chat.dirty = !!owner.value; save(); if (!live.value) pushSoon(); }

  /** Loads what this browser has. Call again after the sign-in check. */
  function load() {
    const d = read(key()) || { chats: [], gone: [] };
    /* an answer that was being written when the page closed stays as it was, marked as unfinished */
    for (const c of d.chats) for (const m of c.messages || []) if (m.busy) { delete m.busy; delete m.searching; m.cut = true; }
    list.value = d.chats.filter(c => c && c.id);
    gone.value = d.gone || [];
    guestChats.value = owner.value ? (read(KEY)?.chats.length || 0) : 0;
    if (owner.value) pull();
  }

  /* ---------- the learner's account ---------- */
  let timer = 0, pushing = null;
  function pushSoon() { if (!owner.value) return; clearTimeout(timer); timer = setTimeout(push, 800); }
  const clean = c => ({ age: settings.age, title: c.title, mode: c.mode, updated: c.updated, messages: c.messages.map(({ role, content, sources, web, stopped, help }) => ({ role, content, ...(sources?.length ? { sources } : {}), ...(web?.length ? { web } : {}), ...(stopped ? { stopped } : {}), ...(help ? { help } : {}) })) });

  function push() {
    if (!owner.value) return Promise.resolve();
    return (pushing ||= pushAll().finally(() => { pushing = null; }));
  }
  async function pushAll() {
    const who = owner.value;
    sync.value = "busy";
    let ok = true;
    for (const id of [...gone.value]) {
      try { await request("DELETE", "/chats/" + id); gone.value = gone.value.filter(x => x !== id); } catch { ok = false; }
    }
    for (const c of list.value.filter(c => c.dirty && c.messages && live.value?.chatId !== c.id)) {
      const sent = c.updated;
      try {
        const r = await request("PUT", "/chats/" + c.id, clean(c));
        if (owner.value !== who) return;
        if (r.saved === false) {
          /* another device saved a newer copy: keep both, so neither device loses what was written there */
          const mine = JSON.parse(JSON.stringify(c));
          Object.assign(c, r.chat, { dirty: false, synced: true });
          list.value.push(Object.assign(mine, { id: newId(), dirty: true, synced: false }));
          pushSoon();
        } else { c.synced = true; if (c.updated === sent) c.dirty = false; }
      } catch { ok = false; }
    }
    save();
    sync.value = ok ? "ok" : "bad";
  }
  async function pull() {
    const who = owner.value;
    sync.value = "busy";
    let remote;
    try { remote = (await request("GET", "/chats")).chats; } catch { sync.value = "bad"; return; }
    if (owner.value !== who) return;
    const there = new Map(remote.map(r => [r.id, r]));
    list.value = list.value.filter(c => c.dirty || !c.synced || there.has(c.id));
    for (const r of remote) {
      if (gone.value.includes(r.id)) continue;
      const c = list.value.find(x => x.id === r.id);
      if (!c) list.value.push({ id: r.id, title: r.title, updated: r.updated, mode: "answer", messages: null, synced: true });
      else if (!c.dirty && r.updated > c.updated) Object.assign(c, { title: r.title, updated: r.updated, messages: null });
    }
    save();
    if (currentId.value) open(currentId.value);
    await push();
  }

  /* ---------- choosing and tidying ---------- */
  async function open(id) {
    currentId.value = id;
    openFailed.value = "";
    const c = current.value;
    if (!c || c.messages) return;
    opening.value = id;
    try { const { chat } = await request("GET", "/chats/" + id); Object.assign(c, { title: chat.title, mode: chat.mode, updated: chat.updated, messages: chat.messages }); save(); }
    catch { if (currentId.value === id) openFailed.value = id; }
    finally { if (opening.value === id) opening.value = ""; }
  }
  function startNew() { currentId.value = ""; draftMode.value = "answer"; web.value = false; openFailed.value = ""; }
  function rename(id, title) { const c = list.value.find(x => x.id === id); if (c && c.messages && title.trim()) { c.title = title.trim().slice(0, 120); touch(c); } }
  function remove(id) {
    if (live.value?.chatId === id) stop();
    list.value = list.value.filter(c => c.id !== id);
    if (owner.value) gone.value.push(id);
    if (currentId.value === id) startNew();
    save(); pushSoon();
  }
  async function removeAll() {
    stop();
    clearTimeout(timer);
    await pushing;
    if (owner.value) await request("DELETE", "/chats");
    list.value = []; gone.value = [];
    startNew(); save();
  }
  function importGuest() {
    const have = new Set(list.value.map(c => c.id));
    for (const c of read(KEY)?.chats || []) if (c.messages && !have.has(c.id)) list.value.push({ ...c, dirty: true, synced: false });
    save();
    try { localStorage.removeItem(KEY); } catch { /* storage blocked */ }
    guestChats.value = 0;
    push();
  }
  /** Before signing out: send what is left, then clear this browser's copy, which others may use. */
  async function leave() {
    clearTimeout(timer);
    await push();
    if (sync.value === "ok") { try { localStorage.removeItem(key()); } catch { /* storage blocked */ } }
  }

  /* ---------- asking ---------- */
  function stop() { live.value?.stop(); }

  async function answer(chat, { resume = null } = {}) {
    if (live.value) return;
    const gate = new AbortController();
    live.value = { chatId: chat.id, stop: () => gate.abort() };
    let msg = resume;
    if (!msg) { chat.messages.push({ role: "assistant", content: "", busy: true }); msg = chat.messages[chat.messages.length - 1]; }
    msg.busy = true; delete msg.cut; delete msg.error; delete msg.stopped;
    save();
    let finish = resume ? "time" : "";
    const on = {
      searching: () => { msg.searching = true; },
      start: d => { delete msg.searching; if (d.web?.length) msg.web = d.web; if (typeof d.left === "number") left.value = d.left; if (d.sources?.length) msg.sources = d.sources; },
      text: d => { msg.content += d.t; },
      help: d => {
        msg.help = d.kind;
        /* the list of chats can be seen by others, so what was said here is not used as the chat's name */
        const said = chat.messages.filter(m => m.role === "user").pop();
        if (said && chat.title === titleOf(said.content)) chat.title = t("newChat");
      },
      done: d => { finish = d.finish; }
    };
    const body = more => ({ age: settings.age, mode: chat.mode, lang: settings.lang, messages: chat.messages.filter(m => m.content.trim()).map(({ role, content }) => ({ role, content })), ...more });
    try {
      if (!resume) await streamChat(body({ web: web.value }), { signal: gate.signal, on });
      /* Catalyst allows 30 seconds a call, so a long answer comes in parts. Ask for the rest, three times at most. */
      for (let i = 0; i < 3 && (finish === "time" || finish === "length") && msg.content.trim(); i++) {
        const before = msg.content.length;
        await streamChat(body({ continue: true }), { signal: gate.signal, on });
        if (msg.content.length === before) break;
      }
      if (finish !== "stop") { if (msg.content.trim()) msg.cut = true; else msg.error = "slow"; }
    } catch (e) {
      if (gate.signal.aborted) msg.stopped = true;
      else { msg.error = e instanceof ApiError ? e.code : "server"; if (!(e instanceof ApiError)) console.error(e); if (/^limit_/.test(msg.error)) left.value = 0; if (msg.error === "declined") msg.content = ""; if (msg.error === "limit_guest" && settings.age !== "adult") msg.error = "limit_member"; }
    }
    delete msg.busy; delete msg.searching;
    /* stopped before a word was written: there is nothing to keep */
    if (msg.stopped && !msg.content.trim()) chat.messages.splice(chat.messages.indexOf(msg), 1);
    live.value = null;
    touch(chat);
  }

  const dropFailed = chat => { const m = chat.messages[chat.messages.length - 1]; if (m?.role === "assistant" && !m.content.trim() && !m.help) chat.messages.pop(); };

  function send(text) {
    text = text.trim();
    if (!text || live.value) return false;
    let chat = current.value;
    if (chat && !chat.messages) return false;
    if (!chat) {
      list.value.push({ id: newId(), title: titleOf(text), mode: draftMode.value, updated: Date.now(), messages: [] });
      chat = list.value[list.value.length - 1];
      currentId.value = chat.id;
    }
    dropFailed(chat);
    chat.messages.push({ role: "user", content: text });
    answer(chat);
    return true;
  }
  function retry() {
    const chat = current.value;
    if (!chat?.messages || live.value) return;
    if (chat.messages[chat.messages.length - 1]?.role === "assistant") chat.messages.pop();
    if (chat.messages.length) answer(chat);
  }
  function edit(index, text) {
    const chat = current.value;
    if (!chat?.messages || live.value || !text.trim()) return;
    if (index === 0 && chat.title === titleOf(chat.messages[0].content)) chat.title = titleOf(text);
    chat.messages.splice(index);
    chat.messages.push({ role: "user", content: text.trim() });
    answer(chat);
  }
  function resume() { const chat = current.value, m = chat?.messages?.[chat.messages.length - 1]; if (m?.role === "assistant") answer(chat, { resume: m }); }

  return { list, sorted, current, currentId, mode, web, live, left, sync, full, opening, openFailed, guestChats, load, open, startNew, rename, remove, removeAll, importGuest, leave, stop, send, retry, edit, resume };
});
