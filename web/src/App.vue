<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from "vue";
import Composer from "./components/Composer.vue";
import Message from "./components/Message.vue";
import SidePanel from "./components/SidePanel.vue";
import AccountDialog from "./components/AccountDialog.vue";
import SideIcon from "./components/SideIcon.vue";
import Modal from "./components/Modal.vue";
import AgeGate from "./components/AgeGate.vue";
import AccountButton from "./components/AccountButton.vue";
import LangSwitch from "./components/LangSwitch.vue";
import TabBar from "./components/TabBar.vue";
import HistoryPage from "./components/HistoryPage.vue";
import SpacePage from "./components/SpacePage.vue";
import JoinDialog from "./components/JoinDialog.vue";
import ProjectsPage from "./components/ProjectsPage.vue";
import NotesPage from "./components/NotesPage.vue";
import PlannerPage from "./components/PlannerPage.vue";
import ProgressPage from "./components/ProgressPage.vue";
import ExtensionsPage from "./components/ExtensionsPage.vue";
import CustomizePage from "./components/CustomizePage.vue";
import ConnectPage from "./components/ConnectPage.vue";
import SettingsPage from "./components/SettingsPage.vue";
import ReportDialog from "./components/ReportDialog.vue";
import Ic from "./components/Ic.vue";
import { useChats } from "./stores/chats.js";
import { useSettings } from "./stores/settings.js";
import { usePlanner } from "./stores/planner.js";
import { useNotebook } from "./stores/notebook.js";
import { useCustomize } from "./stores/customize.js";
import { useSpaces } from "./stores/spaces.js";
import { niceTime } from "./lib/days.js";
import { account, startAccount, noAccount, signOut, goOnAsGuest, member } from "./account.js";
import { request } from "./api.js";
import { loadAvatar, forgetAvatar } from "./avatar.js";
import { desk, forgetDesk } from "./lib/salesiq.js";
import { tellVisit } from "./lib/visit.js";
import { CONTACT_EMAIL } from "./config.js";
import { useTranslate } from "./stores/translate.js";
import { t } from "./i18n.js";

const chats = useChats(), settings = useSettings(), planner = usePlanner(), notebook = useNotebook(), customize = useCustomize(), spaces = useSpaces(), tl = useTranslate(), { tr } = tl;
const wide = matchMedia("(min-width: 1180px)"), side = matchMedia("(min-width: 861px)"), upright = ref(side.matches);      // as in main.css: a side bar from 861 on
const turned = () => { upright.value = side.matches; };
const health = ref(null), problem = ref("");
const composer = ref(null), scroller = ref(null), panel = ref(null), dialog = ref(null), failed = ref(false), nameDraft = ref("");
const chat = computed(() => chats.current);
const messages = computed(() => chat.value?.messages || []);

/* Everything but the chat is a page of its own. The bar has History, Projects, Notes, the Scheduler, Progress, Extensions, Customize, HelpDesk (named "connect" in the code and the address) and Settings; Memory, Skills and the Activity log
   are parts of Settings that the + menu and shortcuts open too, and count there as part of the one they were opened from. Projects, Notes, the Scheduler, Memory and Skills need an account, and
   accounts are for 18 and over, so under-18s are not shown them. */
const PAGES = ["history", "projects", "notes", "planner", "progress", "extensions", "customize", "connect", "memory", "skills", "activity", "settings"], MEMBERS = ["projects", "notes", "planner", "progress", "extensions", "customize", "memory", "skills", "activity"];
/* guests can write to the team too, but it is a chat with people, so under-18s are not shown it, not even by its address */
const closed = p => (MEMBERS.includes(p) && !account.user) || (p === "connect" && settings.age !== "adult");
const SET = ["settings", "memory", "skills", "activity"];      // the pages that are shown inside the Settings panel
const view = ref("chat"), part = ref(""), space = ref(""), from = ref("chat"), inside = ref(false), memoryDraft = ref("");
const lacks = p => ["notes", "planner", "progress", "extensions", "activity", "customize"].includes(p) && !!health.value && !health.value.can?.[p === "customize" ? "custom" : p];      // an older Amen has nowhere to keep them
const tabs = computed(() => ["chat", "history", ...(settings.age === "adult" ? ["projects", "notes", "planner", "progress", "extensions", "customize", "connect"].filter(p => !lacks(p)) : []), "settings"]);
const page = computed(() => (closed(view.value) || lacks(view.value) ? "chat" : view.value));
/* a phone has room for five: what does not fit is behind More */
const CLOSE = ["chat", "history", "planner", "progress"];
const bar = computed(() => (upright.value || tabs.value.length <= 5 ? tabs.value : [...tabs.value.filter(k => CLOSE.includes(k)), "more"]));
const here = computed(() => (tabs.value.includes(page.value) ? page.value : inside.value ? "settings" : from.value));
function go(where, draft = "") {
  const [to, sub = ""] = where.split("/");
  if (MEMBERS.includes(to) && !account.user) return show({ kind: "account" });
  memoryDraft.value = draft;
  if (SET.includes(to) && !SET.includes(view.value)) { from.value = view.value; room = space.value; }
  inside.value = false;
  view.value = to; part.value = sub; space.value = "";
}
/* Settings opens over the page the learner was on (from), and Back leads there again. A part chosen in the menu of the panel
   (inside) leads back to that menu where the menu and the part do not fit side by side; SettingsPage says which one it is. */
let room = "";      // the Learn Space that was open on that page
function within(where) { go(where); inside.value = true; }
function leavePart(to) { if (to === "settings") go("settings"); else if (from.value === "projects" && room) openSpace(room); else go(from.value); }

/* the open chat (#chat-<id>) or page (#memory) is in the address, so Back and Reload work */
function openSpace(id) { go("projects"); space.value = id; }
function fromAddress() {
  if (location.hash.startsWith("#join-")) spaces.readInvite();
  const there = PAGES.find(p => location.hash === "#" + p);
  part.value = /^#settings\/([a-z0-9-]+)$/.exec(location.hash)?.[1] || "";
  if (part.value) { view.value = "settings"; return; }
  space.value = (!closed("projects") && /^#space-([a-z0-9]{14})$/.exec(location.hash)?.[1]) || "";
  if (space.value) { view.value = "projects"; return; }
  if (there && !closed(there)) { view.value = there; return; }
  view.value = "chat";
  const id = /^#chat-([\w-]+)$/.exec(location.hash)?.[1];
  if (id && chats.list.some(c => c.id === id)) { if (id !== chats.currentId || !chat.value?.messages) chats.open(id); } else chats.startNew();
}
watch([() => chats.currentId, page, part, space], ([id, shown, sub, room], [before]) => {
  const want = shown === "projects" && room ? "#space-" + room : shown !== "chat" ? "#" + shown + (shown === "settings" && sub ? "/" + sub : "") : id ? "#chat-" + id : "";
  if (account.ready && location.hash !== want) history.pushState(null, "", want || location.pathname + location.search);
  if (id !== before || shown !== "chat") panel.value = null;
  if (shown === "chat") nextTick(toEnd);
});

async function check() {
  try { health.value = await request("GET", "/health"); problem.value = health.value.ready ? "" : "notReady"; }
  catch (e) { problem.value = e.code === "not_ready" ? "notReady" : "unreachable"; }
}
onMounted(async () => {
  side.addEventListener("change", turned);
  addEventListener("popstate", fromAddress);
  addEventListener("hashchange", fromAddress);
  check();
  if (settings.age) await begin();
});
async function begin() {
  spaces.readInvite();
  if (settings.age === "adult") await startAccount(); else noAccount();
  loadAvatar();
  chats.load();
  fromAddress();
  composer.value?.focus();
  if (page.value === "chat" && !chats.currentId) nextTick(startHooks);
}
watch(() => account.user && health.value?.can?.activity, on => { if (on) tellVisit(); });
/* what the library has now: a skill in use may have been changed or taken out. The owner hears how many wait */
watch(() => account.user && settings.age === "adult" && health.value?.can?.custom, on => { if (on) customize.read().then(() => { if (page.value === "chat" && !chats.currentId && chats.mode === "answer" && !chats.skill) startHooks(); }).catch(() => { /* the copy in this browser goes on */ }); });
/* an invitation to a Learn Space waits until the learner is signed in, and is not for under-18s */
const notice = ref("");
watch(() => [spaces.invite, account.ready && settings.age, health.value], ([d, age]) => {
  if (!d || !age || !health.value) return;
  if (age !== "adult") { spaces.dropInvite(); notice.value = "spAdults"; }
  else if (!account.user) { notice.value = "spSignIn"; if (account.available) show({ kind: "account" }); }
  else if (health.value.can?.spaces) { notice.value = ""; show({ kind: "join" }); }
});
watch(() => account.user && settings.age === "adult" && health.value?.can?.spaces, on => { if (on) spaces.load(); });
/* The other way round is not offered; Settings says how. */
function toUnder18() { settings.setAge("minor"); location.reload(); }
const adult = computed(() => settings.age === "adult");
/* files and skills need an account, and accounts are for 18 and over */
const can = computed(() => (adult.value ? health.value?.can : null));
onBeforeUnmount(() => { side.removeEventListener("change", turned); removeEventListener("popstate", fromAddress); removeEventListener("hashchange", fromAddress); });
/* the name of a chat is not in the title of another page, which the team's chat widget reads */
watch(() => [settings.lang, tr(chat.value?.title || ""), page.value], () => { document.title = page.value !== "chat" ? t(page.value) + " · " + t("brand") : chat.value?.title ? tr(chat.value.title) + " · " + t("brand") : t("siteTitle"); }, { immediate: true });

/* follow the answer as it grows, unless the learner has scrolled up to read */
const atEnd = ref(true);
function onScroll() { const s = scroller.value; atEnd.value = s.scrollHeight - s.scrollTop - s.clientHeight < 80; }
function toEnd() { const s = scroller.value; if (s) { s.scrollTop = s.scrollHeight; atEnd.value = true; } }
watch(() => messages.value[messages.value.length - 1]?.content, () => { if (atEnd.value) requestAnimationFrame(() => { if (atEnd.value) toEnd(); }); });
watch(() => messages.value.length, () => nextTick(toEnd));

function newChat(project, hooked = true) { view.value = "chat"; chats.startNew(typeof project === "string" ? project : ""); nextTick(() => { composer.value?.focus(); if (hooked) startHooks(); }); }

/* The learner's hooks (Customize). They choose how Amen helps, keep an answer in Notes or write in the box; nothing is
   ever sent by itself. */
const hooksFor = when => (account.user && can.value?.custom ? customize.hooks.filter(h => h.when === when) : []), hooked = ref(null);
const put = (h, x = "") => { if (composer.value?.empty()) composer.value.write(h.value.replaceAll("{topic}", x)); };
function startHooks() {
  if (chats.currentId) return;
  for (const h of hooksFor("chat")) { if (h.then === "mode") chats.choose(h.value); else if (h.then === "skill" && customize.skills.concat(can.value.skills || []).some(s => s.id === h.value)) chats.skill = h.value; else if (h.then === "ask") put(h); }
}
watch(() => chats.live, (now, was) => {
  const c = !now && was && chats.list.find(x => x.id === was.chatId), m = c?.messages?.[c.messages.length - 1];
  if (m?.role !== "assistant" || !m.content.trim() || m.error || m.stopped || m.cut || m.help) return;
  for (const h of hooksFor("answer")) {
    if (h.then === "ask") { if (c.id === chats.currentId) put(h); continue; }
    const asked = c.messages[c.messages.length - 2]?.content || "";
    if (!notebook.notes.some(n => n.text === m.content)) hooked.value = { text: t(notebook.add(asked.trim().split("\n")[0], m.content) ? "hookNoted" : "notesFull", { name: h.name }) };
  }
});
watch(() => planner.ended, e => { const h = e && hooksFor("done").find(x => x.then === "ask"); if (h) hooked.value = { text: t("hookDone", { name: h.name, x: e.title }), start: h.value.replaceAll("{topic}", e.title) }; });
watch(() => [page.value, messages.value.length], () => { if (hooked.value && !hooked.value.start) hooked.value = null; });
/* a new chat with the topic written in the box: it is asked only when the learner sends it */
function study(words) { newChat("", false); nextTick(() => composer.value?.write(words)); }
/* the learner tests themselves on a topic */
function quiz(words) { study(words); chats.choose("quiz"); }
function attach(file) { newChat("", false); nextTick(() => composer.value?.attach([file])); }
function openChat(id) { view.value = "chat"; chats.open(id); }

let opener = null;
function openPanel(p) { opener = document.activeElement; panel.value = p; if (!wide.matches) nextTick(() => document.querySelector(".panel [data-close]")?.focus()); }
function closePanel() { panel.value = null; nextTick(() => opener?.isConnected && opener.focus()); }

function show(d) {
  if (d.kind === "account" && account.user) return go("settings");
  failed.value = false; sure.value = false; nameDraft.value = d.title || ""; dialog.value = d;
}
async function makeSpace() {
  /* the learner may close this dialog, and open another, before the answer comes */
  const d = dialog.value, { project, stay } = d;
  failed.value = ""; busy.value = true;
  try { const id = await spaces.create(nameDraft.value.trim()); if (project) chats.setSpace(project, id); if (dialog.value === d) { dialog.value = null; if (stay) within("settings/space-" + id); else openSpace(id); } }
  catch (e) { if (dialog.value === d) failed.value = e?.code === "spaces_full" ? "spTooMany" : "spFailed"; }
  busy.value = false;
}
const busy = ref(false);
function saveName() {
  const { kind, id, assign } = dialog.value;
  dialog.value = null;
  if (kind === "project") { const made = chats.addProject(nameDraft.value); if (made && assign) chats.assign(made); else if (made) newChat(made); }
  else if (kind === "renameproject") chats.renameProject(id, nameDraft.value);
  else chats.rename(id, nameDraft.value);
}
const sure = ref(false), leaving = ref(false);
async function removeAccount() {
  failed.value = ""; leaving.value = true;
  try { await chats.erase(); } catch (e) { failed.value = e.code === "account_kept" ? "accountKept" : "accountFailed"; leaving.value = false; return; }
  forgetAvatar(); forgetDesk();
  try { sessionStorage.setItem("thozhan-goodbye", "1"); } catch { /* storage blocked */ }
  try { await signOut(); } catch { location.replace(location.pathname); }
}
/* an account that cannot be reached is news only for those who have one here */
const cutOff = computed(() => account.trouble === "failed" && member()), again = () => location.reload();
const goodbye = ref(false);
try { goodbye.value = !!sessionStorage.getItem("thozhan-goodbye"); sessionStorage.removeItem("thozhan-goodbye"); } catch { /* storage blocked */ }
async function removeAll() { failed.value = false; try { await chats.removeAll(); dialog.value = null; } catch { failed.value = true; } }
function onEsc() { if (!dialog.value && panel.value) closePanel(); }
</script>
<template>
  <div :class="['app', { 'panel-open': panel }]" @keydown.esc="onEsc">
    <main class="main">
      <header class="topbar">
        <div>
          <img class="mark" src="/logo-mark.svg" alt="" width="38" height="38">
          <AccountButton v-if="adult && !upright" @click="show({ kind: 'account' })" />
        </div>
        <h1><span>{{ t("brand") }}</span></h1>
        <div>
          <button v-if="chat || page !== 'chat'" type="button" class="iconbtn topnew" :aria-label="t('newChat')" :title="t('newChat')" @click="newChat()"><SideIcon n="chat" /></button>
          <!-- on a phone these are in Settings; the language stays at hand until the first question -->
          <button type="button" class="iconbtn roomy" :aria-label="t('theme')" :title="t('theme')" @click="settings.toggleTheme()"><Ic :n="settings.theme === 'dark' ? 'sun' : 'moon'" /></button>
          <button type="button" :class="['iconbtn', 'roomy', 'doodlebtn', { on: settings.doodles }]" :aria-label="t('doodles')" :title="t('doodles')" :aria-pressed="settings.doodles" @click="settings.toggleDoodles()"><SideIcon n="kolam" /></button>
          <LangSwitch :class="{ roomy: chat || page !== 'chat' }" />
        </div>
      </header>
      <div v-if="problem" class="banner" role="status">{{ t(problem) }} <button v-if="problem === 'unreachable'" type="button" class="linkbtn" @click="check">{{ t("retry") }}</button></div>
      <div v-if="account.trouble === 'trying' && !account.ready" class="banner" role="status">{{ t("acTrying") }}</div>
      <div v-else-if="cutOff" class="banner" role="status">{{ t("acFailed") }} <button type="button" class="linkbtn" @click="again">{{ t("retry") }}</button></div>
      <div v-else-if="account.ended && !goodbye" class="banner" role="status">{{ t("acEnded") }} <button type="button" class="linkbtn" @click="show({ kind: 'account' })">{{ t("signIn") }}</button> <button type="button" class="linkbtn" @click="goOnAsGuest">{{ t("close") }}</button></div>
      <div v-if="goodbye" class="banner" role="status">{{ t("accountGone") }} <button type="button" class="linkbtn" @click="goodbye = false">{{ t("close") }}</button></div>
      <div v-if="notice" class="banner" role="status">{{ t(notice) }} <button v-if="notice === 'spSignIn'" type="button" class="linkbtn" @click="show({ kind: 'account' })">{{ t("signIn") }}</button> <button type="button" class="linkbtn" @click="notice = ''; spaces.dropInvite()">{{ t("close") }}</button></div>
      <!-- once, when there is something to show in Tamil: the browser fetches its translator only after a tap -->
      <div v-if="tl.wanted && tl.needed && tl.state === 'ask'" class="banner due" role="status"><span>{{ t(tl.failed ? "trFailed" : "trAsk") }}</span><button type="button" class="btn small" @click="tl.start">{{ t(tl.failed ? "retry" : "trYes") }}</button><button type="button" class="btn quiet small" @click="tl.stop">{{ t("trNo") }}</button></div>
      <div v-else-if="tl.wanted && tl.state === 'loading' && tl.needed" class="banner" role="status">{{ t("trLoading") }} <progress :value="tl.got" max="100" :aria-label="t('trLoading')" /></div>
      <div v-if="chats.full" class="banner" role="alert">{{ t("storageFull") }}</div>

      <div v-if="planner.due" class="banner due" role="status"><span>{{ t("planDue", { x: planner.due.plan.title, time: niceTime(planner.due.plan.time, settings.lang) }) }}</span><button type="button" class="btn small" @click="study(t(planner.due.plan.kind === 'exam' ? 'planRevise' : 'planTeach', { x: planner.due.plan.title })); planner.putAway(planner.due)">{{ t("planStart") }}</button><button type="button" class="btn quiet small" @click="planner.putAway(planner.due)">{{ t("close") }}</button></div>

      <div v-if="hooked" class="banner due" role="status"><span>{{ hooked.text }}</span><button v-if="hooked.start" type="button" class="btn small" @click="study(hooked.start); hooked = null">{{ t("planStart") }}</button><button type="button" class="btn quiet small" @click="hooked = null">{{ t("close") }}</button></div>

      <div v-if="page !== 'chat'" :class="['page', { panelled: SET.includes(page) }]">
        <h2 v-if="!SET.includes(page)">{{ t(page === "projects" && space ? "space1" : page) }}</h2>
        <HistoryPage v-if="page === 'history'" @open="openChat" @dialog="show" />
        <SpacePage v-else-if="page === 'projects' && space" :id="space" :project="chats.projects.find(p => p.space === space)?.id" @back="space = ''" @open="openChat" @report="d => show({ kind: 'report', ...d })" />
        <ProjectsPage v-else-if="page === 'projects'" :shared="!!(account.user && can?.spaces)" @space="openSpace" @new="newChat" @open="openChat" @dialog="show" />
        <NotesPage v-else-if="page === 'notes'" :key="memoryDraft" :start="memoryDraft" />
        <PlannerPage v-else-if="page === 'planner'" @start="study" />
        <ProgressPage v-else-if="page === 'progress'" @quiz="quiz" />
        <ExtensionsPage v-else-if="page === 'extensions'" @attach="attach" />
        <CustomizePage v-else-if="page === 'customize'" :site="health?.can?.skills" @page="go" @ask="study" />
        <ConnectPage v-else-if="page === 'connect'" />
        <SettingsPage v-else :can="can" :part="page === 'settings' ? part : page" :draft="memoryDraft" :back="from" :inside="inside || page === 'settings'" @back="leavePart" @open="openChat" @changed="check" @dialog="show" @page="within" @removeaccount="show({ kind: 'removeaccount' })" @removeall="dialog = { kind: 'removeall' }" @under18="toUnder18" />
      </div>
      <!-- kept while another page is open, so that a half-written question is still there afterwards -->
      <div v-show="page === 'chat'" class="talk">
      <template v-if="chat">
        <div ref="scroller" class="scroller" tabindex="-1" @scroll.passive="onScroll">
          <div class="thread">
            <p v-if="chats.opening === chat.id" class="quiet" role="status">{{ t("loadingChat") }}</p>
            <p v-else-if="chats.openFailed === chat.id" class="notice bad" role="alert">{{ t("loadFailed") }}</p>
            <Message v-for="(m, i) in messages" :key="chat.id + i + m.role" :m="m" :index="i" :last="i === messages.length - 1" :mode="chat.mode" :memory="!!(account.user && health?.can?.memory)" :notes="!!(account.user && health?.can?.notes)" :question="messages[i - 1]?.content || ''"
              @code="n => openPanel({ kind: 'code', at: i, i: n })" @autocode="n => { if (wide.matches && !panel) panel = { kind: 'code', at: i, i: n }; }" @lesson="l => openPanel({ kind: 'lesson', lesson: l })" @file="f => openPanel({ kind: 'file', file: f })" @remember="text => go('memory', text)" @note="id => go('notes', id)" @signin="show({ kind: 'account' })" @report="show({ kind: 'report', question: messages[i - 1]?.content, answer: m.content })" />
          </div>
        </div>
        <div class="dock"><button v-if="!atEnd" type="button" class="iconbtn toend" :aria-label="t('scrollDown')" @click="toEnd"><Ic n="down" /></button><Composer ref="composer" reply :web="adult && !!health?.web" :can="can" :shown="page === 'chat'" @page="go" @new="newChat()" @newproject="show({ kind: 'project', assign: true })" @signin="show({ kind: 'account' })" @sent="toEnd" @file="f => openPanel({ kind: 'file', file: f })" /></div>
      </template>
      <div v-else class="welcome">
        <div class="welcome-in">
          <img src="/logo-mark.svg" alt="" width="72" height="72">
          <h2>{{ account.user?.first ? t("helloName", { name: account.user.first }) : t("hello") }}</h2>
          <p class="lede">{{ t("ask") }}</p>
          <p v-if="chats.project" class="inwhich"><SideIcon n="project" /><span :title="tl.was(chats.project.name)">{{ tr(chats.project.name) }}</span><button type="button" class="linkbtn" @click="newChat()">{{ t("leaveProject") }}</button></p>
          <Composer ref="composer" :web="adult && !!health?.web" :can="can" :shown="page === 'chat'" @page="go" @new="newChat()" @newproject="show({ kind: 'project', assign: true })" @signin="show({ kind: 'account' })" @file="f => openPanel({ kind: 'file', file: f })" />
        </div>
      </div>
      </div>
      <p class="sr" role="status">{{ chats.live ? t(messages[messages.length - 1]?.searching ? "searching" : "thinking") : "" }}</p>
    </main>
    <SidePanel v-if="panel" :panel="panel" :message="panel.kind === 'code' ? messages[panel.at] : null" @close="closePanel" />
    <TabBar v-if="settings.age" :tabs="bar" :rest="tabs.filter(k => !bar.includes(k))" :here="here" :now="bar.includes(here) ? here : 'more'" :counts="{ planner: account.user ? planner.left : 0, projects: spaces.waiting, connect: desk.unread, customize: account.user ? customize.queued : 0, more: desk.unread + spaces.waiting + (account.user ? customize.queued : 0) }" @go="go"><AccountButton v-if="adult && upright" @click="show({ kind: 'account' })" /></TabBar>

    <AgeGate v-if="!settings.age" @done="begin" />
    <ReportDialog v-if="dialog?.kind === 'report'" :question="dialog.question" :answer="dialog.answer" @close="dialog = null" />
    <AccountDialog v-else-if="dialog?.kind === 'account'" @close="dialog = null" @removeall="dialog = { kind: 'removeall' }" />
    <Modal v-else-if="dialog?.kind === 'project'" :title="t('newProject')" @close="dialog = null">
      <p>{{ t("projectWhat") }}</p>
      <form class="stack" @submit.prevent="saveName"><label>{{ t("projectName") }}<input v-model="nameDraft" maxlength="60" :placeholder="t('projectExample')" autofocus></label><button class="btn" :disabled="!nameDraft.trim()">{{ t("create") }}</button></form>
    </Modal>
    <JoinDialog v-else-if="dialog?.kind === 'join' && spaces.invite" :key="spaces.invite.id + spaces.invite.code" @close="dialog = null" @go="id => { dialog = null; openSpace(id); }" />
    <Modal v-else-if="dialog?.kind === 'space'" :title="t('spNew')" @close="dialog = null">
      <p>{{ t(dialog.project ? "spFromProject" : "spacesWhat") }}</p>
      <form class="stack" @submit.prevent="makeSpace"><label>{{ t("spName") }}<input v-model="nameDraft" maxlength="60" autofocus></label><p class="quiet">{{ t("spSee") }}</p><p v-if="failed" class="bad" role="alert">{{ t(failed) }}</p><button class="btn" :disabled="busy || !nameDraft.trim()">{{ t("create") }}</button></form>
    </Modal>
    <Modal v-else-if="dialog?.kind === 'move'" :title="t('moveTo')" @close="dialog = null">
      <div class="movelist"><button v-for="p in [...chats.projects, { id: '', name: t('noProject') }]" :key="p.id" type="button" :aria-pressed="(chats.list.find(c => c.id === dialog.id)?.project || '') === p.id" @click="chats.moveChat(dialog.id, p.id); dialog = null"><span>{{ tr(p.name) }}</span><Ic v-if="(chats.list.find(c => c.id === dialog.id)?.project || '') === p.id" n="check" /></button></div>
    </Modal>
    <Modal v-else-if="dialog?.kind === 'removeproject'" :title="t('deleteProject')" @close="dialog = null">
      <p>{{ t("deleteProjectText", { name: tr(dialog.title) }) }}</p><div class="pair"><button type="button" class="btn quiet" autofocus @click="dialog = null">{{ t("cancel") }}</button><button type="button" class="btn danger" @click="chats.removeProject(dialog.id); dialog = null">{{ t("remove") }}</button></div>
    </Modal>
    <Modal v-else-if="dialog?.kind === 'rename' || dialog?.kind === 'renameproject'" :title="t('rename')" @close="dialog = null">
      <form class="stack" @submit.prevent="saveName"><label>{{ t(dialog.kind === "rename" ? "newName" : "projectName") }}<input v-model="nameDraft" :maxlength="dialog.kind === 'rename' ? 120 : 60" autofocus></label><button class="btn" :disabled="!nameDraft.trim()">{{ t("done") }}</button></form>
    </Modal>
    <Modal v-else-if="dialog?.kind === 'remove'" :title="t('deleteOne')" @close="dialog = null">
      <p>{{ t("deleteOneText", { title: tr(dialog.title) }) }}</p><div class="pair"><button type="button" class="btn quiet" autofocus @click="dialog = null">{{ t("cancel") }}</button><button type="button" class="btn danger" @click="chats.remove(dialog.id); dialog = null">{{ t("remove") }}</button></div>
    </Modal>
    <Modal v-else-if="dialog?.kind === 'removeaccount'" :title="t('accountDelete')" @close="dialog = null">
      <p>{{ t("accountDeleteWhat") }}</p><p>{{ t("accountDeleteOther") }}</p>
      <label class="tick"><input v-model="sure" type="checkbox"><span>{{ t("accountDeleteSure") }}</span></label>
      <p v-if="failed" class="bad" role="alert">{{ t(failed) }} <a :href="'mailto:' + CONTACT_EMAIL">{{ CONTACT_EMAIL }}</a></p>
      <div class="pair"><button type="button" class="btn quiet" autofocus @click="dialog = null">{{ t("cancel") }}</button><button type="button" class="btn danger" :disabled="!sure || leaving" @click="removeAccount">{{ t("accountDelete") }}</button></div>
    </Modal>
    <Modal v-else-if="dialog?.kind === 'removeall'" :title="t('deleteAll')" @close="dialog = null">
      <p>{{ t("deleteAllSure") }}</p><p v-if="failed" class="bad" role="alert">{{ t("deleteFailed") }}</p><div class="pair"><button type="button" class="btn quiet" autofocus @click="dialog = null">{{ t("cancel") }}</button><button type="button" class="btn danger" @click="removeAll">{{ t("deleteAll") }}</button></div>
    </Modal>
  </div>
</template>
