<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from "vue";
import Sidebar from "./components/Sidebar.vue";
import Composer from "./components/Composer.vue";
import Message from "./components/Message.vue";
import SidePanel from "./components/SidePanel.vue";
import AccountDialog from "./components/AccountDialog.vue";
import SideIcon from "./components/SideIcon.vue";
import Modal from "./components/Modal.vue";
import AgeGate from "./components/AgeGate.vue";
import TabBar from "./components/TabBar.vue";
import ProjectsPage from "./components/ProjectsPage.vue";
import SettingsPage from "./components/SettingsPage.vue";
import MemoryPanel from "./components/MemoryPanel.vue";
import SkillsPanel from "./components/SkillsPanel.vue";
import SettingsDialog from "./components/SettingsDialog.vue";
import ReportDialog from "./components/ReportDialog.vue";
import Ic from "./components/Ic.vue";
import { useChats } from "./stores/chats.js";
import { useSettings } from "./stores/settings.js";
import { account, startAccount, noAccount } from "./account.js";
import { request } from "./api.js";
import { pageLink } from "./config.js";
import { t } from "./i18n.js";

const chats = useChats(), settings = useSettings();
const small = matchMedia("(max-width: 860px)"), isSmall = ref(small.matches), drawer = ref(false);
const wide = matchMedia("(min-width: 1180px)");
const sideOpen = computed(() => (isSmall.value ? drawer.value : settings.sidebar));
const health = ref(null), problem = ref("");
const composer = ref(null), scroller = ref(null), menuBtn = ref(null), panel = ref(null), dialog = ref(null), failed = ref(false), nameDraft = ref("");
const chat = computed(() => chats.current);
const messages = computed(() => chat.value?.messages || []);

function setSide(open) {
  if (isSmall.value) drawer.value = open; else settings.setSidebar(open);
  nextTick(() => { if (!open) menuBtn.value?.focus(); else if (isSmall.value) document.querySelector(".side .iconbtn")?.focus(); });
}
const onResize = () => { isSmall.value = small.matches; drawer.value = false; };

/* On a phone, Projects, Memory, Skills and Settings are pages of their own, chosen in the bar at the foot. A wider screen
   has them in the sidebar and in the Settings box. Accounts are for 18 and over, so under-18s have no bar: only the chat. */
const PAGES = ["projects", "memory", "skills", "settings"];
const view = ref("chat"), memoryDraft = ref("");
const tabs = computed(() => ["chat", "projects", ...(health.value?.can?.memory ? ["memory"] : []), ...(health.value?.can?.skills ? ["skills"] : [])]);
const barred = computed(() => isSmall.value && settings.age === "adult");
const page = computed(() => (barred.value && account.user ? view.value : "chat"));
function go(to) {
  if (to !== "chat" && !account.user) return show({ kind: "account" });
  memoryDraft.value = "";
  view.value = to;
}

/* the open chat (#chat-<id>) or page (#memory) is in the address, so Back and Reload work */
function fromAddress() {
  const there = PAGES.find(p => location.hash === "#" + p);
  if (there && account.user) { view.value = there; return; }
  view.value = "chat";
  const id = /^#chat-([\w-]+)$/.exec(location.hash)?.[1];
  if (id && chats.list.some(c => c.id === id)) { if (id !== chats.currentId || !chat.value?.messages) chats.open(id); } else chats.startNew();
}
watch([() => chats.currentId, page], ([id, shown], [before]) => {
  const want = shown !== "chat" ? "#" + shown : id ? "#chat-" + id : "";
  if (account.ready && location.hash !== want) history.pushState(null, "", want || location.pathname + location.search);
  if (id !== before) panel.value = null;
  if (shown === "chat") nextTick(toEnd);
});

async function check() {
  try { health.value = await request("GET", "/health"); problem.value = health.value.ready ? "" : "notReady"; }
  catch (e) { problem.value = e.code === "not_ready" ? "notReady" : "unreachable"; }
}
onMounted(async () => {
  small.addEventListener("change", onResize);
  addEventListener("popstate", fromAddress);
  addEventListener("hashchange", fromAddress);
  check();
  if (settings.age) await begin();
});
async function begin() {
  if (settings.age === "adult") await startAccount(); else noAccount();
  chats.load();
  fromAddress();
  composer.value?.focus();
}
/* The other way round is not offered here; the About box says how. */
function toUnder18() { settings.setAge("minor"); location.reload(); }
const adult = computed(() => settings.age === "adult");
/* files and skills need an account, and accounts are for 18 and over */
const can = computed(() => (adult.value ? health.value?.can : null));
onBeforeUnmount(() => { small.removeEventListener("change", onResize); removeEventListener("popstate", fromAddress); removeEventListener("hashchange", fromAddress); });
watch(() => [settings.lang, chat.value?.title], () => { document.title = (chat.value?.title ? chat.value.title + " · " : "") + t("brand"); }, { immediate: true });

/* follow the answer as it grows, unless the learner has scrolled up to read */
const atEnd = ref(true);
function onScroll() { const s = scroller.value; atEnd.value = s.scrollHeight - s.scrollTop - s.clientHeight < 80; }
function toEnd() { const s = scroller.value; if (s) { s.scrollTop = s.scrollHeight; atEnd.value = true; } }
watch(() => messages.value[messages.value.length - 1]?.content, () => { if (atEnd.value) requestAnimationFrame(() => { if (atEnd.value) toEnd(); }); });
watch(() => messages.value.length, () => nextTick(toEnd));

function newChat(project) { view.value = "chat"; chats.startNew(typeof project === "string" ? project : ""); drawer.value = false; nextTick(() => composer.value?.focus()); }
function openChat(id) { view.value = "chat"; chats.open(id); drawer.value = false; }

let opener = null;
function openPanel(p) { opener = document.activeElement; panel.value = p; if (!wide.matches) nextTick(() => document.querySelector(".panel [data-close]")?.focus()); }
function closePanel() { panel.value = null; nextTick(() => opener?.isConnected && opener.focus()); }

function show(d) {
  if (barred.value && account.user && ["account", "memory", "skills"].includes(d.kind)) { drawer.value = false; view.value = d.kind === "account" ? "settings" : d.kind; memoryDraft.value = d.draft || ""; return; }
  failed.value = false; nameDraft.value = d.title || ""; drawer.value = false; dialog.value = d; }
function saveName() {
  const { kind, id } = dialog.value;
  dialog.value = null;
  if (kind === "project") { const made = chats.addProject(nameDraft.value); if (made) newChat(made); }
  else if (kind === "renameproject") chats.renameProject(id, nameDraft.value);
  else chats.rename(id, nameDraft.value);
}
async function removeAll() { failed.value = false; try { await chats.removeAll(); dialog.value = null; } catch { failed.value = true; } }
function onEsc() { if (dialog.value) return; if (drawer.value) setSide(false); else if (panel.value) closePanel(); }
</script>
<template>
  <div :class="['app', { 'side-open': sideOpen, 'panel-open': panel }]" @keydown.esc="onEsc">
    <div v-if="isSmall && drawer" class="scrim" @click="setSide(false)" />
    <Sidebar v-show="sideOpen" :can="health?.can" @new="newChat" @open="openChat" @close="setSide(false)" @dialog="show" />
    <main class="main" :inert="isSmall && drawer">
      <header class="topbar">
        <button v-show="!sideOpen" ref="menuBtn" type="button" class="iconbtn" :aria-label="t('openMenu')" @click="setSide(true)"><Ic n="menu" /></button>
        <h1>{{ page !== "chat" ? t(page) : chat ? chat.title : t("brand") }}</h1>
        <button v-if="(chat || page !== 'chat') && !sideOpen" type="button" class="iconbtn" :aria-label="t('newChat')" :title="t('newChat')" @click="newChat()"><SideIcon n="chat" /></button>
        <button type="button" :class="['iconbtn', 'doodlebtn', { on: settings.doodles }]" :aria-label="t('doodles')" :title="t('doodles')" :aria-pressed="settings.doodles" @click="settings.toggleDoodles()"><SideIcon n="kolam" /></button>
      </header>
      <div v-if="problem" class="banner" role="status">{{ t(problem) }} <button v-if="problem === 'unreachable'" type="button" class="linkbtn" @click="check">{{ t("retry") }}</button></div>
      <div v-if="chats.full" class="banner" role="alert">{{ t("storageFull") }}</div>

      <div v-if="page !== 'chat'" class="page">
        <ProjectsPage v-if="page === 'projects'" @new="newChat" @open="openChat" @dialog="show" />
        <MemoryPanel v-else-if="page === 'memory'" :key="memoryDraft" :draft="memoryDraft" />
        <SkillsPanel v-else-if="page === 'skills'" :listed="health?.can?.skills" @changed="check" />
        <SettingsPage v-else @removeall="dialog = { kind: 'removeall' }" @about="show({ kind: 'about' })" />
      </div>
      <!-- kept while another page is open, so that a half-written question is still there afterwards -->
      <div v-show="page === 'chat'" class="talk">
      <template v-if="chat">
        <div ref="scroller" class="scroller" tabindex="-1" @scroll.passive="onScroll">
          <div class="thread">
            <p v-if="chats.opening === chat.id" class="quiet" role="status">{{ t("loadingChat") }}</p>
            <p v-else-if="chats.openFailed === chat.id" class="notice bad" role="alert">{{ t("loadFailed") }}</p>
            <Message v-for="(m, i) in messages" :key="chat.id + i + m.role" :m="m" :index="i" :last="i === messages.length - 1" :mode="chat.mode" :memory="!!(account.user && health?.can?.memory)"
              @code="n => openPanel({ kind: 'code', at: i, i: n })" @autocode="n => { if (wide.matches && !panel) panel = { kind: 'code', at: i, i: n }; }" @lesson="l => openPanel({ kind: 'lesson', lesson: l })" @file="f => openPanel({ kind: 'file', file: f })" @remember="text => show({ kind: 'memory', draft: text })" @signin="show({ kind: 'account' })" @report="show({ kind: 'report', question: messages[i - 1]?.content, answer: m.content })" />
          </div>
        </div>
        <div class="dock"><button v-if="!atEnd" type="button" class="iconbtn toend" :aria-label="t('scrollDown')" @click="toEnd"><Ic n="down" /></button><Composer ref="composer" reply :web="adult && !!health?.web" :can="can" @signin="show({ kind: 'account' })" @sent="toEnd" @file="f => openPanel({ kind: 'file', file: f })" /></div>
      </template>
      <div v-else class="welcome">
        <div class="welcome-in">
          <img src="/logo-mark.webp" alt="" width="72" height="72">
          <h2>{{ account.user?.first ? t("helloName", { name: account.user.first }) : t("hello") }}</h2>
          <p class="lede">{{ t("ask") }}</p>
          <p v-if="chats.project" class="inwhich"><SideIcon n="project" /><span>{{ chats.project.name }}</span><button type="button" class="linkbtn" @click="newChat()">{{ t("leaveProject") }}</button></p>
          <Composer ref="composer" :web="adult && !!health?.web" :can="can" @signin="show({ kind: 'account' })" @file="f => openPanel({ kind: 'file', file: f })" />
        </div>
      </div>
      </div>
      <TabBar v-if="barred" :tabs="tabs" :now="page" @go="go" />
      <p class="sr" role="status">{{ chats.live ? t(messages[messages.length - 1]?.searching ? "searching" : "thinking") : "" }}</p>
    </main>
    <SidePanel v-if="panel" :panel="panel" :message="panel.kind === 'code' ? messages[panel.at] : null" @close="closePanel" />

    <AgeGate v-if="!settings.age" @done="begin" />
    <ReportDialog v-if="dialog?.kind === 'report'" :question="dialog.question" :answer="dialog.answer" @close="dialog = null" />
    <SettingsDialog v-else-if="account.user && ['account', 'memory', 'skills'].includes(dialog?.kind)" :section="dialog.kind" :draft="dialog.draft" :can="can" @close="dialog = null" @changed="check" @removeall="dialog = { kind: 'removeall' }" />
    <AccountDialog v-else-if="dialog?.kind === 'account'" @close="dialog = null" @removeall="dialog = { kind: 'removeall' }" />
    <Modal v-else-if="dialog?.kind === 'about'" :title="t('about')" @close="dialog = null">
      <p>{{ t("aboutWhat") }}</p>
      <p>{{ health?.base ? t(health.maker ? "aboutBaseMaker" : "aboutBase", { base: health.base, host: health.host, maker: health.maker }) : t("aboutBaseUnknown") }}</p>
      <h3>{{ t("aboutPrivacy") }}</h3><p>{{ t("aboutPrivacyText") }}</p><p v-if="adult && health?.web">{{ t("aboutPrivacyWeb") }}</p><p>{{ t("aboutFree") }}</p>
      <h3>{{ t("ageGroup") }}</h3>
      <p v-if="adult">{{ t("ageIsAdult") }} <button type="button" class="linkbtn" @click="toUnder18">{{ t("ageSwitch") }}</button></p><p v-else>{{ t("ageIsMinor") }}</p>
      <p>{{ t("readMore") }} <a :href="pageLink('safe-use')" target="_blank">{{ t("safeUse") }}</a> · <a :href="pageLink('privacy')" target="_blank">{{ t("privacy") }}</a></p>
    </Modal>
    <Modal v-else-if="dialog?.kind === 'project'" :title="t('newProject')" @close="dialog = null">
      <p>{{ t("projectWhat") }}</p>
      <form class="stack" @submit.prevent="saveName"><label>{{ t("projectName") }}<input v-model="nameDraft" maxlength="60" :placeholder="t('projectExample')" autofocus></label><button class="btn" :disabled="!nameDraft.trim()">{{ t("create") }}</button></form>
    </Modal>
    <Modal v-else-if="dialog?.kind === 'move'" :title="t('moveTo')" @close="dialog = null">
      <div class="movelist"><button v-for="p in [...chats.projects, { id: '', name: t('noProject') }]" :key="p.id" type="button" :aria-pressed="(chats.list.find(c => c.id === dialog.id)?.project || '') === p.id" @click="chats.moveChat(dialog.id, p.id); dialog = null"><span>{{ p.name }}</span><Ic v-if="(chats.list.find(c => c.id === dialog.id)?.project || '') === p.id" n="check" /></button></div>
    </Modal>
    <Modal v-else-if="dialog?.kind === 'removeproject'" :title="t('deleteProject')" @close="dialog = null">
      <p>{{ t("deleteProjectText", { name: dialog.title }) }}</p><div class="pair"><button type="button" class="btn quiet" autofocus @click="dialog = null">{{ t("cancel") }}</button><button type="button" class="btn danger" @click="chats.removeProject(dialog.id); dialog = null">{{ t("remove") }}</button></div>
    </Modal>
    <Modal v-else-if="dialog?.kind === 'rename' || dialog?.kind === 'renameproject'" :title="t('rename')" @close="dialog = null">
      <form class="stack" @submit.prevent="saveName"><label>{{ t(dialog.kind === "rename" ? "newName" : "projectName") }}<input v-model="nameDraft" :maxlength="dialog.kind === 'rename' ? 120 : 60" autofocus></label><button class="btn" :disabled="!nameDraft.trim()">{{ t("done") }}</button></form>
    </Modal>
    <Modal v-else-if="dialog?.kind === 'remove'" :title="t('deleteOne')" @close="dialog = null">
      <p>{{ t("deleteOneText", { title: dialog.title }) }}</p><div class="pair"><button type="button" class="btn quiet" autofocus @click="dialog = null">{{ t("cancel") }}</button><button type="button" class="btn danger" @click="chats.remove(dialog.id); dialog = null">{{ t("remove") }}</button></div>
    </Modal>
    <Modal v-else-if="dialog?.kind === 'removeall'" :title="t('deleteAll')" @close="dialog = null">
      <p>{{ t("deleteAllSure") }}</p><p v-if="failed" class="bad" role="alert">{{ t("deleteFailed") }}</p><div class="pair"><button type="button" class="btn quiet" autofocus @click="dialog = null">{{ t("cancel") }}</button><button type="button" class="btn danger" @click="removeAll">{{ t("deleteAll") }}</button></div>
    </Modal>
  </div>
</template>
