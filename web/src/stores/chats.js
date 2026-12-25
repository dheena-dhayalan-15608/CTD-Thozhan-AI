/* The chats: asking Amen, keeping them in this browser and, for signed-in learners, in their account.
   Every chat is written to the browser first, so nothing is lost when the network is. A chat that still has to
   reach the account is marked `dirty`; deletions still to be passed on are kept in `gone`.
   A project is a named group of chats: a chat in one has its id in `project`. */
import { defineStore } from "pinia";
import { ref, computed } from "vue";
import { request, streamChat, ApiError } from "../api.js";
import { account } from "../account.js";
import { useSettings } from "./settings.js";
import { useMemory } from "./memory.js";
import { useNotebook } from "./notebook.js";
import { usePlanner } from "./planner.js";
import { useProgress } from "./progress.js";
import { useCustomize } from "./customize.js";
import { mine } from "../lib/mine.js";
import { t } from "../i18n.js";

const KEY = "thozhan-chats-v1";
const newId = () => (crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 12) + "-0000");
const read = key => { try { const d = JSON.parse(localStorage.getItem(key)); return d && Array.isArray(d.chats) ? d : null; } catch { return null; } };
const titleOf = text => { const line = text.trim().split("\n")[0].trim(); return line.length > 60 ? line.slice(0, 57).trimEnd() + "…" : line; };

export const useChats = defineStore("chats", () => {
  const settings = useSettings(), memory = useMemory(), notebook = useNotebook(), planner = usePlanner(), progress = useProgress(), customize = useCustomize();
  const list = ref([]), gone = ref([]), currentId = ref(""), draftMode = ref("answer"), draftSkill = ref(""), web = ref(false), server = ref("");   // web: the learner asked for a web search; server: the id of a server from the library to ask
  const projects = ref([]), draftProject = ref("");      // [{ id, name }], and the project the next new chat belongs to
  let at = { updated: 0, base: 0, dirty: false };        // when the projects changed here, the account's copy last seen, still to send?
  const live = ref(null);            // the answer being written: { chatId, stop }
  const left = ref(null), sync = ref(""), full = ref(false), opening = ref(""), openFailed = ref("");
  const owner = computed(() => account.user?.id || "");
  const key = () => (owner.value ? KEY + ":" + owner.value : KEY);

  const current = computed(() => list.value.find(c => c.id === currentId.value) || null);
  const sorted = computed(() => [...list.value].sort((a, b) => b.updated - a.updated));
  const mode = computed({ get: () => current.value?.mode || draftMode.value, set: m => { if (current.value) { current.value.mode = m; touch(current.value); } else draftMode.value = m; } });
  /* A skill takes the place of the mode, so choosing one puts the other back. */
  const skill = computed({ get: () => (current.value ? current.value.skill || "" : draftSkill.value), set: s => { if (s) mode.value = "answer"; if (current.value) { if (s) current.value.skill = s; else delete current.value.skill; touch(current.value); } else draftSkill.value = s; } });
  function choose(m) { if (m !== "answer" && skill.value) skill.value = ""; mode.value = m; }
  const guestChats = ref(0);

  function save() {
    try {
      localStorage.setItem(key(), JSON.stringify({ chats: list.value, gone: gone.value, projects: projects.value, projectsAt: at }));
      full.value = false;
    } catch (e) { full.value = e?.name === "QuotaExceededError"; }
  }
  function touch(chat) { chat.updated = Math.max(Date.now(), chat.updated + 1); chat.dirty = !!owner.value; save(); if (!live.value) pushLater(); }

  /** Loads what this browser has. Call again after the sign-in check. */
  function load() {
    memory.load();
    notebook.load();
    planner.load();
    progress.load();
    customize.load();
    const d = read(key()) || { chats: [], gone: [] };
    /* an answer that was being written when the page closed stays as it was, marked as unfinished */
    for (const c of d.chats) for (const m of c.messages || []) if (m.busy) { delete m.busy; delete m.searching; m.cut = true; }
    list.value = d.chats.filter(c => c && c.id);
    gone.value = d.gone || [];
    projects.value = Array.isArray(d.projects) ? d.projects.filter(p => p && p.id && p.name) : [];
    at = { updated: 0, base: 0, dirty: false, ...d.projectsAt };
    draftProject.value = "";
    guestChats.value = owner.value ? (read(KEY)?.chats.length || 0) : 0;
    if (owner.value) pull();
  }

  /* ---------- the learner's account ---------- */
  let timer = 0, pushing = null, since = 0;
  function pushSoon() { if (!owner.value) return; clearTimeout(timer); timer = setTimeout(push, 800); }
  /* Every save writes the whole chat, and Zoho's free plan allows only so many writes a month. So a chat is sent when the
     learner pauses for a minute, after five minutes at the latest, and at once when they leave the page, open Settings or
     sign out. It is in this browser from the first moment. */
  function pushLater() { if (!owner.value) return; since ||= Date.now(); clearTimeout(timer); timer = setTimeout(push, Math.max(800, Math.min(60000, since + 300000 - Date.now()))); }
  const waiting = computed(() => !!owner.value && (at.dirty || !!gone.value.length || list.value.some(c => c.dirty)));
  const flush = () => (waiting.value && !live.value ? push() : undefined);
  document.addEventListener("visibilitychange", () => { if (document.hidden) flush(); });
  const clean = c => ({ age: settings.age, title: c.title, mode: c.mode, ...(c.skill ? { skill: c.skill } : {}), updated: c.updated, messages: c.messages.map(({ role, content, at, files, sources, web, asked, stopped, help }) => ({ role, content, ...(at ? { at } : {}), ...(files?.length ? { files } : {}), ...(sources?.length ? { sources } : {}), ...(web?.length ? { web } : {}), ...(asked ? { asked } : {}), ...(stopped ? { stopped } : {}), ...(help ? { help } : {}) })) });

  function push() {
    if (!owner.value) return Promise.resolve();
    return (pushing ||= pushAll().finally(() => { pushing = null; }));
  }
  async function pushAll() {
    const who = owner.value;
    clearTimeout(timer); since = 0;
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
    if (at.dirty) {
      const sent = at.updated;
      try {
        const r = await request("PUT", "/projects", { age: settings.age, updated: sent, projects: projects.value, chats: Object.fromEntries(list.value.filter(c => c.project).map(c => [c.id, c.project])) });
        if (owner.value !== who) return;
        if (r.saved === false) { joinProjects(r.doc); pushSoon(); } else { at.base = sent; if (at.updated === sent) at.dirty = false; }
      } catch (e) { if (e?.status !== 404) ok = false; }
    }
    save();
    sync.value = ok ? "ok" : "bad";
  }
  /** Projects changed here and on another device: keep both. */
  function joinProjects(doc) {
    projects.value = [...doc.projects, ...projects.value.filter(p => !doc.projects.some(q => q.id === p.id))].slice(0, 50);
    for (const c of list.value) if (!c.project && doc.chats[c.id]) c.project = doc.chats[c.id];
    at = { updated: Math.max(Date.now(), doc.updated + 1), base: doc.updated, dirty: true };
  }
  async function pullProjects() {
    let doc;
    try { doc = await mine("projects", "/projects"); } catch { return; }
    if (!doc) { if (projects.value.length) at.dirty = true; }
    else if (at.dirty) { if (doc.updated !== at.base) joinProjects(doc); }
    else {
      projects.value = doc.projects;
      for (const c of list.value) if (doc.chats[c.id]) c.project = doc.chats[c.id]; else delete c.project;
      at = { updated: doc.updated, base: doc.updated, dirty: false };
    }
  }
  function touchProjects() { at.updated = Math.max(Date.now(), at.updated + 1); at.dirty = !!owner.value; save(); pushSoon(); }
  function addProject(name) {
    name = name.trim().slice(0, 60);
    if (!name || projects.value.length >= 50) return "";
    const id = newId();
    projects.value.push({ id, name });
    touchProjects();
    return id;
  }
  function renameProject(id, name) { const p = projects.value.find(x => x.id === id); if (p && name.trim()) { p.name = name.trim().slice(0, 60); touchProjects(); } }
  /** Remembers which Learn Space was made from a project. */
  function setSpace(id, space) { const p = projects.value.find(x => x.id === id); if (p) { p.space = space; touchProjects(); } }
  /** The chats of a deleted project stay, outside any project. */
  function removeProject(id) {
    projects.value = projects.value.filter(p => p.id !== id);
    for (const c of list.value) if (c.project === id) delete c.project;
    if (draftProject.value === id) draftProject.value = "";
    touchProjects();
  }
  function moveChat(chatId, projectId) {
    const c = list.value.find(x => x.id === chatId);
    if (!c) return;
    if (projects.value.some(p => p.id === projectId)) c.project = projectId; else delete c.project;
    touchProjects();
  }
  /** The project of the open chat, or of the new one that is about to be written. */
  function assign(projectId) { if (current.value) moveChat(current.value.id, projectId); else draftProject.value = projects.value.some(p => p.id === projectId) ? projectId : ""; }
  const project = computed(() => projects.value.find(p => p.id === (current.value ? current.value.project : draftProject.value)) || null);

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
    await pullProjects();
    if (owner.value !== who) return;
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
    try { const { chat } = await request("GET", "/chats/" + id); Object.assign(c, { title: chat.title, mode: chat.mode, skill: chat.skill || "", updated: chat.updated, messages: chat.messages }); save(); }
    catch { if (currentId.value === id) openFailed.value = id; }
    finally { if (opening.value === id) opening.value = ""; }
  }
  function startNew(projectId = "") { currentId.value = ""; draftProject.value = projectId; draftMode.value = "answer"; draftSkill.value = ""; web.value = false; server.value = ""; openFailed.value = ""; }
  /** A chat of the learner's own, made from one that somebody shared. Returns its id. */
  function adopt(title, messages) {
    const c = { id: newId(), title: String(title).slice(0, 120), mode: "answer", updated: Date.now(), messages: messages.map(({ role, content, web }) => ({ role, content, at: Date.now(), ...(web?.length ? { web } : {}) })), dirty: !!owner.value };
    list.value.push(c); save(); pushSoon();
    return c.id;
  }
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
    list.value = []; gone.value = []; projects.value = [];
    at = { updated: 0, base: 0, dirty: false };
    startNew(); save();
    memory.again();
  }
  function importGuest() {
    const have = new Set(list.value.map(c => c.id));
    const guest = read(KEY), extra = (guest?.projects || []).filter(p => !projects.value.some(q => q.id === p.id));
    if (extra.length) { projects.value.push(...extra); touchProjects(); }
    for (const c of guest?.chats || []) if (c.messages && !have.has(c.id)) list.value.push({ ...c, dirty: true, synced: false });
    save();
    try { localStorage.removeItem(KEY); } catch { /* storage blocked */ }
    guestChats.value = 0;
    push();
  }
  /** The learner's account and everything in it, here and on the server. */
  async function erase() {
    stop();
    clearTimeout(timer);
    await pushing;
    await request("DELETE", "/account", { confirm: "DELETE" });
    clearTimeout(timer);
    try { localStorage.removeItem(key()); } catch { /* storage blocked */ }
    memory.forget();
    notebook.forget();
    planner.forget();
    progress.forget();
    customize.forget();
    list.value = []; gone.value = []; projects.value = [];
    at = { updated: 0, base: 0, dirty: false };
  }
  /** Before signing out: send what is left, then clear this browser's copy, which others may use. */
  async function leave() {
    clearTimeout(timer);
    await Promise.all([push(), memory.leave(), notebook.leave(), planner.leave(), progress.leave(), customize.leave()]);
    if (sync.value === "ok") { try { localStorage.removeItem(key()); } catch { /* storage blocked */ } }
  }

  /* ---------- asking ---------- */
  function stop() { live.value?.stop(); }

  async function answer(chat, { resume = null } = {}) {
    if (live.value) return;
    const gate = new AbortController();
    live.value = { chatId: chat.id, stop: () => gate.abort() };
    let msg = resume;
    if (!msg) { chat.messages.push({ role: "assistant", content: "", at: Date.now(), busy: true }); msg = chat.messages[chat.messages.length - 1]; }
    msg.busy = true; delete msg.cut; delete msg.error; delete msg.stopped;
    save();
    let finish = resume ? "time" : "";
    const on = {
      searching: () => { msg.searching = true; },
      start: d => { delete msg.searching; if (d.web?.length) msg.web = d.web; if (d.asked) msg.asked = d.asked; if (typeof d.left === "number") left.value = d.left; if (d.sources?.length) msg.sources = d.sources; },
      text: d => { msg.content += d.t; },
      help: d => {
        msg.help = d.kind;
        /* the list of chats can be seen by others, so what was said here is not used as the chat's name */
        const said = chat.messages.filter(m => m.role === "user").pop();
        if (said && chat.title === titleOf(said.content)) chat.title = t("newChat");
      },
      done: d => { finish = d.finish; }
    };
    const body = more => ({ age: settings.age, mode: chat.mode, lang: settings.lang, ...(chat.skill && owner.value ? { skill: chat.skill } : {}), ...(memory.active.length ? { memory: memory.active } : {}), messages: toSend(chat.messages), ...more });
    try {
      if (!resume) await streamChat(body({ web: web.value, ...(server.value && owner.value ? { server: server.value } : {}) }), { signal: gate.signal, on });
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

  /* Only the newest files go with a question: Amen reads no others, and they are the largest part of it. Files and
     skills belong to signed-in learners; a chat that has them can still be carried on without. */
  function toSend(messages) {
    const said = messages.filter(m => m.content.trim()), at = said.findLastIndex(m => m.files?.length);
    return said.map(({ role, content, files }, i) => ({ role, content, ...(i === at && owner.value ? { files } : {}) }));
  }

  const dropFailed = chat => { const m = chat.messages[chat.messages.length - 1]; if (m?.role === "assistant" && !m.content.trim() && !m.help) chat.messages.pop(); };

  function send(text, files = []) {
    text = text.trim();
    if (!text || live.value) return false;
    let chat = current.value;
    if (chat && !chat.messages) return false;
    if (!chat) {
      list.value.push({ id: newId(), title: titleOf(text), mode: draftMode.value, ...(draftSkill.value ? { skill: draftSkill.value } : {}), updated: Date.now(), messages: [], ...(project.value ? { project: project.value.id } : {}) });
      if (draftProject.value) touchProjects();
      chat = list.value[list.value.length - 1];
      currentId.value = chat.id;
    }
    dropFailed(chat);
    chat.messages.push({ role: "user", content: text, at: Date.now(), ...(files.length ? { files } : {}) });
    progress.count("q");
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
    const { files } = chat.messages[index];
    chat.messages.splice(index);
    chat.messages.push({ role: "user", content: text.trim(), at: Date.now(), ...(files?.length ? { files } : {}) });
    answer(chat);
  }
  function resume() { const chat = current.value, m = chat?.messages?.[chat.messages.length - 1]; if (m?.role === "assistant") answer(chat, { resume: m }); }

  return { list, sorted, projects, project, addProject, setSpace, adopt, renameProject, removeProject, moveChat, assign, current, currentId, mode, skill, choose, web, server, live, left, sync, full, opening, openFailed, guestChats, load, open, startNew, rename, remove, removeAll, importGuest, leave, erase, flush, waiting, stop, send, retry, edit, resume };
});
