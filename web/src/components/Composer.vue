<script setup>
/* The message box, on one line: a + for how Amen should help, files, skills and web search, then the text, a microphone
   for voice typing, then send or stop. A message that starts with / brings up shortcuts to all of this. What is chosen in the + menu shows as a chip above the text, where it can be taken off again. */
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from "vue";
import Ic from "./Ic.vue";
import SideIcon from "./SideIcon.vue";
import ChoiceIcon from "./ChoiceIcon.vue";
import VoiceStrip from "./VoiceStrip.vue";
import SlashMenu from "./SlashMenu.vue";
import { useChats } from "../stores/chats.js";
import { account } from "../account.js";
import { MODES, MAX_QUESTION } from "../config.js";
import { useMemory } from "../stores/memory.js";
import { useSettings } from "../stores/settings.js";
import { useCustomize } from "../stores/customize.js";
import { ACCEPT, readFile, size } from "../lib/files.js";
import { partName } from "../lib/part.js";
import { canRecord } from "../lib/voice.js";
import { t } from "../i18n.js";
const props = defineProps({ reply: Boolean, web: Boolean, can: { type: Object, default: null }, shown: { type: Boolean, default: true } });
const emit = defineEmits(["sent", "file", "signin", "page", "newproject", "new"]);
const chats = useChats(), settings = useSettings(), memory = useMemory(), customize = useCustomize();
const text = ref(""), area = ref(null), open = ref(false), root = ref(null), plusBtn = ref(null), picker = ref(null);
const excess = computed(() => text.value.length - MAX_QUESTION);
const ready = computed(() => account.ready && !!text.value.trim() && !reading.value && excess.value <= 0 && !chats.live && !chats.opening && !chats.openFailed);
const note = computed(() => speaking.value ? t(props.can?.voice?.host ? "voiceWhere" : "voiceWhereElse", { host: props.can?.voice?.host }) : heard.value ? t("voiceCheck") : excess.value > 0 ? t("tooLong", { n: excess.value }) : chats.left === null || chats.left > 3 ? t("caution") : chats.left === 1 ? t("leftOne") : chats.left ? t("left", { n: chats.left }) : t("leftNone"));

function fit() { const a = area.value; if (!a) return; a.style.height = "auto"; a.style.height = Math.min(a.scrollHeight, innerHeight * 0.4) + "px"; }
watch(text, () => { heard.value = false; nextTick(fit); });
/* Chatting needs no account; files and skills do. A guest sees them, and choosing one opens the sign-in. */
const member = computed(() => !!account.user);
function needsAccount() { if (member.value) return false; open.value = false; emit("signin"); return true; }

/* files: { key, name, parts, at }. Only the chosen part of each goes with the question. */
const files = ref([]), reading = ref(0), trouble = ref(""), dragging = ref(false);
const chosen = f => ({ name: f.name, part: f.parts[f.at].part, text: f.parts[f.at].text });
const room = computed(() => (props.can?.files || 0) - files.value.reduce((n, f) => n + Math.max(...f.parts.map(p => size(p.text))), 0));
let nextKey = 1;
async function attach(list) {
  if (needsAccount()) return;
  trouble.value = ""; open.value = false;
  for (const file of [...list]) {
    /* parts are made to fit the room that is left, so there has to be enough of it for a useful piece */
    if (files.value.length >= 3 || room.value < 1500) { trouble.value = t("f_full"); break; }
    reading.value++;
    try { files.value.push({ key: nextKey++, at: 0, ...(await readFile(file, room.value)) }); }
    catch (e) { trouble.value = t("f_" + (e.code && e.name !== "DataCloneError" && typeof e.code === "string" ? e.code : "unreadable"), { name: file.name }); }
    reading.value--;
  }
  if (picker.value) picker.value.value = "";
  area.value?.focus({ preventScroll: true });
}
function detach(key) { files.value = files.value.filter(f => f.key !== key); trouble.value = ""; area.value?.focus({ preventScroll: true }); }
function paste(e) { const f = e.clipboardData?.files; if (props.can?.files && f?.length && !e.clipboardData.getData("text/plain")) { e.preventDefault(); attach(f); } }
const carries = e => props.can?.files && [...(e.dataTransfer?.types || [])].includes("Files");
function drop(e) { dragging.value = false; if (carries(e)) { e.preventDefault(); attach(e.dataTransfer.files); } }

const skills = computed(() => (props.can?.skills || []).filter(s => !memory.off.includes(s.id)));
/* a chat that already has a skill keeps it, even when it was turned off later */
const skill = computed(() => member.value && [...(props.can?.skills || []), ...theirs.value].find(s => s.id === chats.skill));
/* the learner's own skills, and those and the servers they use from the library (stores/customize.js) */
const theirs = computed(() => (member.value && props.can?.custom ? customize.skills : [])), servers = computed(() => (member.value && props.can?.custom ? customize.servers : []));
const server = computed(() => servers.value.find(s => s.id === chats.server));
function askServer(id) { chats.server = chats.server === id ? "" : id; open.value = false; area.value?.focus(); }
const say = (s, k) => (settings.lang === "ta" && s[k + "Ta"]) || s[k];
/* Memory, and the page where skills are turned on or off */
function openPage(p) { if (needsAccount()) return; open.value = false; emit("page", p); }
/* the projects are listed inside the menu when asked for; the check mark shows where this chat is */
const choosing = ref(false);
function projectsList() { if (needsAccount()) return; tip.value = null; choosing.value = !choosing.value; nextTick(look); }
function into(id) { chats.assign(id); if (!chats.current) { open.value = false; area.value?.focus(); } }
function makeProject() { open.value = false; emit("newproject"); }
/* CTD's "Project review" skill has the id "project" */
const iconOf = s => (s.id === "project" ? "review" : s.id);

/* Only the icons show, so that the page behind stays in sight. The name of a choice, and what it does, come up in a small
   box when a mouse or the keyboard reaches it. A touch screen cannot point without choosing, so there each icon has its
   name under it. */
const tip = ref(null), tipBox = ref(null);
function hint(e) {
  const b = e.target.closest?.(".plusmenu .set button");
  if (!b || !matchMedia("(hover:hover)").matches || (e.type === "focusin" && !b.matches(":focus-visible"))) { tip.value = null; return; }
  const r = b.getBoundingClientRect(), base = root.value.querySelector(".cbox").getBoundingClientRect(), mid = r.left + r.width / 2 - base.left;
  const at = below.value ? { top: r.bottom + 8 - base.top + "px" } : { bottom: base.bottom - r.top + 8 + "px" };
  tip.value = { name: b.querySelector("b").textContent, words: b.querySelector("small")?.textContent, style: { left: mid + "px", ...at } };
  nextTick(() => { const w = tipBox.value?.offsetWidth; if (w && tip.value) tip.value.style = { ...at, left: Math.max(0, Math.min(base.width - w, mid - w / 2)) + "px" }; });
}
function pickSkill(id) { if (needsAccount()) return; chats.skill = chats.skill === id ? "" : id; open.value = false; area.value?.focus(); }

/* voice typing: the words go where the cursor was, for the learner to read and change before sending */
const voice = computed(() => !!props.can?.voice && settings.voiceOn && canRecord()), speaking = ref(false), heard = ref(false), micBtn = ref(null);
let cursor = [0, 0];
function speak() {
  if (needsAccount()) return;
  cursor = [area.value.selectionStart, area.value.selectionEnd];
  trouble.value = ""; open.value = false; speaking.value = true;
}
function wrote(said) {
  const before = text.value.slice(0, cursor[0]), after = text.value.slice(cursor[1]);
  const start = before + (before && !/\s$/.test(before) ? " " : "") + said;
  text.value = start + (after && !/^\s/.test(after) ? " " : "") + after;
  speaking.value = false;
  /* on a phone the keyboard would cover the words that are to be read */
  nextTick(() => { heard.value = true; fit(); if (!touch.matches) { area.value.focus({ preventScroll: true }); area.value.setSelectionRange(start.length, start.length); } });
}
function quiet(code) { speaking.value = false; if (code) trouble.value = t("e_" + code); nextTick(() => micBtn.value?.focus({ preventScroll: true })); }

/* Shortcuts. "/" at the start of an empty message lists them, and more letters narrow the list: by the command, or by its
   name in either language. One that says how Amen should help can be followed by the question: "/quiz RAM". */
const slug = s => (s.name || "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || s.id;
const commands = computed(() => {
  const can = props.can, own = key => (member.value ? t(key) : t("needAccount")), out = [];
  const put = (id, words, icon, run, o = {}) => { if (!out.some(c => c.id === id)) out.push({ id, words, icon, run, find: "", ...o }); };
  for (const m of MODES) put(m, t("m_" + m) + ". " + t("d_" + m), ["choice", m], () => choose(m), { keeps: true, find: t("m_" + m) });
  if (props.web) put("web", t("webSearch"), ["ic", "globe"], () => { chats.web = true; }, { keeps: true, find: t("webSearch") });
  put("new", t("newChat"), ["side", "chat"], () => emit("new"), { find: t("newChat") });
  if (can?.files) put("file", member.value ? t("attach") + ". " + t("attachWhat") : t("needAccount"), ["ic", "clip"], () => needsAccount() || picker.value.click(), { find: t("attach") });
  if (voice.value) put("voice", own("voiceType"), ["ic", "mic"], speak, { find: t("voiceType") });
  if (can) put("project", own("toProject"), ["side", "project"], () => { if (needsAccount()) return; toggle(); choosing.value = true; }, { find: t("toProject") });
  if (can?.notes) put("notes", own("slashNotes"), ["side", "note"], () => openPage("notes"), { find: t("notes") });
  if (can?.planner) put("schedule", own("slashPlanner"), ["side", "planner"], () => openPage("planner"), { find: t("tab_planner") + " " + t("exams") });
  if (can?.progress) put("progress", own("slashProgress"), ["side", "progress"], () => openPage("progress"), { find: t("tab_progress") });
  if (can?.extensions) put("extensions", own("slashExtensions"), ["side", "extensions"], () => openPage("extensions"), { find: t("tab_extensions") + " github calendar" });
  if (can?.activity) put("activity", own("slashActivity"), ["side", "activity"], () => openPage("activity"), { find: t("activity") + " log audit" });
  if (can?.custom) put("customize", own("slashCustomize"), ["side", "customize"], () => openPage("customize"), { find: t("tab_customize") + " skill hook plugin mcp" });
  if (can) put("helpdesk", t("slashConnect"), ["side", "connect"], () => emit("page", "connect"), { find: t("connect") + " connect contact help" });
  if (can?.memory) put("memory", own("memoryHint"), ["side", "memory"], () => openPage("memory"), { find: t("memory") });
  for (const s of can?.skills ? skills.value : []) put(slug(s), member.value ? say(s, "name") + ". " + say(s, "about") : t("needAccount"), ["choice", iconOf(s), say(s, "name")], () => { if (!needsAccount()) { chats.skill = s.id; area.value?.focus(); } }, { keeps: true, find: s.name + " " + (s.nameTa || "") });
  for (const s of theirs.value) put(slug(s), s.name + ". " + s.about, ["choice", s.id, s.name], () => { chats.skill = s.id; area.value?.focus(); }, { keeps: true, find: s.name });
  for (const s of servers.value) put(slug(s), t("cuAskServer", { name: s.name }), ["side", "extensions"], () => { chats.server = s.id; area.value?.focus(); }, { keeps: true, find: s.name });
  customize.prompts.forEach((p, i) => member.value && can?.custom && put(slug({ name: p.name, id: "ask" }) + "-" + (i + 1), p.text, ["side", "customize"], () => write(p.text), { find: p.name + " " + p.text }));
  if (can?.skills) put("skills", own("skillsManage"), ["side", "skill"], () => openPage("skills"), { find: t("skills") });
  put("history", t("slashHistory"), ["side", "history"], () => emit("page", "history"), { find: t("tab_history") });
  put("settings", t("slashSettings"), ["side", "settings"], () => emit("page", "settings"), { find: t("tab_settings") });
  put("theme", t(settings.theme === "dark" ? "slashLight" : "slashDark"), ["ic", settings.theme === "dark" ? "sun" : "moon"], () => settings.toggleTheme(), { find: t("dark") });
  put("language", settings.lang === "ta" ? "Use the site in English" : "தளத்தைத் தமிழில் பயன்படுத்து", ["ic", "info"], () => settings.chooseLang(settings.lang === "ta" ? "en" : "ta"), { find: "tamil english தமிழ்" });
  return out;
});
const slashAt = ref(0), slashOff = ref(false);
const slash = computed(() => {
  const m = !slashOff.value && !speaking.value && /^\/([\p{L}\p{M}\p{N}-]*)$/u.exec(text.value);
  if (!m) return [];
  const q = m[1].toLocaleLowerCase(), first = commands.value.filter(c => c.id.startsWith(q));
  return q ? [...first, ...commands.value.filter(c => !first.includes(c) && c.find.toLocaleLowerCase().split(/[\s.,]+/).some(w => w.startsWith(q)))] : first;
});
const slashOpen = computed(() => props.shown && slash.value.length > 0);
watch(slashOpen, on => { if (on) { open.value = false; place(); } });
watch(text, now => {
  slashOff.value = false; slashAt.value = 0;
  const m = /^\/([a-z0-9-]+)\s([\s\S]*)$/.exec(now), c = m && commands.value.find(x => x.keeps && x.id === m[1]);
  if (c) { text.value = m[2].trimStart(); c.run(); }
});
function command(c) { text.value = ""; c.run(); }
function slashKey(e) {
  const n = slash.value.length, to = { ArrowDown: slashAt.value + 1, ArrowUp: slashAt.value - 1 }[e.key];
  if (to !== undefined) slashAt.value = (to + n) % n;
  else if (e.key === "Escape") { slashOff.value = true; e.stopPropagation(); }
  else if ((e.key === "Enter" || e.key === "Tab") && !e.shiftKey) command(slash.value[slashAt.value]);
  else return false;
  e.preventDefault();
  return true;
}

function send() { if (ready.value && !speaking.value && chats.send(text.value, files.value.map(chosen))) { text.value = ""; files.value = []; trouble.value = ""; emit("sent"); } }
const touch = matchMedia("(pointer: coarse)"), roomy = matchMedia("(min-width: 861px) and (hover: hover)");
function key(e) {
  if (slashOpen.value && !e.isComposing && e.keyCode !== 229 && slashKey(e)) return;
  /* isComposing: Enter that finishes a word in a Tamil keyboard is not Send. On a phone, Enter is a new line. */
  if (e.key !== "Enter" || e.shiftKey || e.isComposing || e.keyCode === 229 || touch.matches) return;
  e.preventDefault();
  send();
}
/* one way of helping at a time: a mode takes the place of a skill, and the other way round */
function choose(m) { if (chats.skill) chats.skill = ""; chats.choose(m); open.value = false; area.value?.focus(); }
/* On the first page the icons open under the box, away from the greeting; in a chat the box is at the foot, so they open
   over it. They never reach behind the bars. */
const tall = ref(400), below = ref(false), spot = ref({}), more = ref(false);
/* an arrow at the foot while there is more below, on a small touch screen */
function look() { const m = root.value?.querySelector(".plusmenu"); more.value = !!m && m.scrollHeight - m.scrollTop - m.clientHeight > 12; }
function place() {
  const edge = (q, k, or) => document.querySelector(q)?.getBoundingClientRect()[k] ?? or, bar = document.querySelector(".tabbar")?.getBoundingClientRect();
  const box = root.value.querySelector(".cbox").getBoundingClientRect(), seen = window.visualViewport, foot = Math.min(bar && bar.width > bar.height && bar.height ? bar.top : innerHeight, seen ? seen.offsetTop + seen.height : innerHeight);
  below.value = !props.reply && foot - box.bottom > 120;
  tall.value = Math.max(120, below.value ? foot - box.bottom - 14 : box.top - edge(".topbar", "bottom", 0) - 14);
  spot.value = { [below.value ? "top" : "bottom"]: "calc(100% + .45rem)" };
}
function toggle() {
  open.value = !open.value; choosing.value = false; tip.value = null;
  if (!open.value) return;
  place();
  nextTick(() => { root.value.querySelector(".plusmenu button")?.focus({ preventScroll: true }); look(); });
}
function move(e) {
  const all = [...root.value.querySelectorAll(".plusmenu button")], i = all.indexOf(document.activeElement);
  const to = { ArrowDown: i + 1, ArrowRight: i + 1, ArrowUp: i - 1, ArrowLeft: i - 1, Home: 0, End: all.length - 1 }[e.key];
  if (to !== undefined) { e.preventDefault(); all[(to + all.length) % all.length].focus(); }
  if (e.key === "Escape") { e.stopPropagation(); open.value = false; plusBtn.value.focus(); }
  if (e.key === "Tab") open.value = false;
}
const away = e => { if (open.value && !e.target.closest(".plus")) open.value = false; };
onMounted(() => { document.addEventListener("pointerdown", away); fit(); });
onBeforeUnmount(() => document.removeEventListener("pointerdown", away));
/** Puts text in the box, before anything already written there, for the learner to send. */
function write(words) { text.value = words + (text.value.trim() ? "\n" + text.value : ""); nextTick(() => { fit(); if (!touch.matches) { area.value?.focus({ preventScroll: true }); area.value?.setSelectionRange(words.length, words.length); } }); }
defineExpose({ write, attach, empty: () => !text.value.trim(), focus: () => { if (!touch.matches) area.value?.focus({ preventScroll: true }); } });
</script>
<template>
  <form ref="root" class="composer" @submit.prevent="send" @dragover="e => { if (carries(e)) { e.preventDefault(); dragging = true; } }" @dragleave.self="dragging = false" @drop="drop">
    <div :class="['cbox', { dragging }]">
      <div v-if="files.length || reading || skill || server || chats.mode !== 'answer' || (web && chats.web)" class="files">
        <span v-if="chats.mode !== 'answer'" class="filechip modechip"><ChoiceIcon :n="chats.mode" /><span><b>{{ t("m_" + chats.mode) }}</b></span><button type="button" class="chipx" :aria-label="t('skillStop', { name: t('m_' + chats.mode) })" @click="choose('answer')"><Ic n="close" /></button></span>
        <span v-if="skill" class="filechip skillchip"><ChoiceIcon :n="iconOf(skill)" :name="say(skill, 'name')" /><span><b>{{ say(skill, "name") }}</b></span><button type="button" class="chipx" :aria-label="t('skillStop', { name: say(skill, 'name') })" @click="pickSkill(skill.id)"><Ic n="close" /></button></span>
        <span v-if="server" class="filechip"><SideIcon n="extensions" /><span><b>{{ server.name }}</b></span><button type="button" class="chipx" :aria-label="t('skillStop', { name: server.name })" @click="chats.server = ''"><Ic n="close" /></button></span>
        <span v-if="web && chats.web" class="filechip"><Ic n="globe" /><span><b>{{ t("webSearch") }}</b></span><button type="button" class="chipx" :aria-label="t('skillStop', { name: t('webSearch') })" @click="chats.web = false"><Ic n="close" /></button></span>
        <span v-for="f in files" :key="f.key" class="filechip"><button type="button" class="chipname" :aria-label="t('fileSee', { name: f.name })" :title="t('fileSee', { name: f.name })" @click="emit('file', chosen(f))"><Ic n="file" /><b>{{ f.name }}</b></button>
          <select v-if="f.parts.length > 1" v-model="f.at" :aria-label="t('filePart', { name: f.name })"><option v-for="(p, i) in f.parts" :key="i" :value="i">{{ partName(p.part) }}</option></select>
          <button type="button" class="chipx" :aria-label="t('fileRemove', { name: f.name })" @click="detach(f.key)"><Ic n="close" /></button></span>
        <span v-if="reading" class="filechip" role="status">{{ t("fileReading") }}</span>
      </div>
      <p v-if="trouble" class="trouble bad" role="alert">{{ trouble }}</p>
      <p v-else-if="files.some(f => f.parts.length > 1)" class="trouble quiet">{{ t("fileLong") }}</p>
      <VoiceStrip v-if="speaking" :limit="can?.voice?.seconds" :shown="shown" @text="wrote" @trouble="quiet" @close="quiet()" />
      <div v-show="!speaking" class="cbar">
        <div class="plus">
          <button ref="plusBtn" type="button" class="plusbtn" aria-haspopup="menu" :aria-expanded="open" :aria-label="t(can ? 'plus' : 'mode')" :title="t(can ? 'plus' : 'mode')" @click="toggle"><Ic n="plus" /></button>
          <div v-if="open" class="plusmenu" :style="{ maxHeight: tall + 'px', ...spot }" role="menu" :aria-label="t(can ? 'plus' : 'mode')" @keydown="move" @scroll.passive="look(); tip = null" @pointerover="hint" @pointerleave="tip = null" @focusin="hint" @focusout="tip = null">
            <div class="tray">
              <div v-if="can || web" class="set" role="group" :aria-label="t('plus')">
                <button v-if="can?.files" type="button" role="menuitem" tabindex="-1" @click="needsAccount() || picker.click()"><Ic n="clip" /><span class="word"><b>{{ t("attach") }}</b><small>{{ t(member ? "attachWhat" : "needAccount") }}</small></span></button>
                <button v-if="can?.memory" type="button" role="menuitem" tabindex="-1" @click="openPage('memory')"><SideIcon n="memory" /><span class="word"><b>{{ t("memory") }}</b><small>{{ t(member ? "memoryHint" : "needAccount") }}</small></span></button>
                <button v-if="can" type="button" role="menuitem" tabindex="-1" :class="{ lit: chats.project }" :aria-expanded="choosing" @click="projectsList"><SideIcon n="project" /><span class="word"><b>{{ t("toProject") }}</b><small>{{ !member ? t("needAccount") : chats.project ? t("inProject", { name: chats.project.name }) : t("toProjectHint") }}</small></span></button>
                <button v-if="web" type="button" role="menuitemcheckbox" tabindex="-1" :aria-checked="chats.web" @click="chats.web = !chats.web; open = false; area.focus()"><Ic n="globe" /><span class="word"><b>{{ t("webSearch") }}</b><small>{{ t("webHint") }}</small></span></button>
                <button v-for="s in servers" :key="s.id" type="button" role="menuitemcheckbox" tabindex="-1" :aria-checked="chats.server === s.id" @click="askServer(s.id)"><SideIcon n="extensions" /><span class="word"><b>{{ s.name }}</b><small>{{ t("cuServerNote") }}</small></span></button>
              </div>
              <div class="set" role="group" :aria-label="t('mode')">
                <button v-for="m in MODES" :key="m" type="button" role="menuitemradio" tabindex="-1" :aria-checked="chats.mode === m && !skill" @click="choose(m)"><ChoiceIcon :n="m" /><span class="word"><b>{{ t("m_" + m) }}</b><small>{{ t("d_" + m) }}</small></span></button>
              </div>
              <div v-if="can?.skills" class="set" role="group" :aria-label="t('skills')">
                <button v-for="s in skills" :key="s.id" type="button" role="menuitemradio" tabindex="-1" :aria-checked="chats.skill === s.id" @click="pickSkill(s.id)"><ChoiceIcon :n="iconOf(s)" :name="say(s, 'name')" /><span class="word"><b>{{ say(s, "name") }}</b><small>{{ member ? say(s, "about") : t("needAccount") }}</small></span></button>
                <button v-for="s in theirs" :key="s.id" type="button" role="menuitemradio" tabindex="-1" :aria-checked="chats.skill === s.id" @click="pickSkill(s.id)"><ChoiceIcon :n="s.id" :name="s.name" /><span class="word"><b>{{ s.name }}</b><small>{{ s.about }}</small></span></button>
                <button v-if="member" type="button" role="menuitem" tabindex="-1" @click="openPage('skills')"><SideIcon n="settings" /><span class="word"><b>{{ t("skillsManage") }}</b></span></button>
              </div>
            </div>
            <div v-if="choosing" class="pickproject" role="group" :aria-label="t('toProject')">
              <button v-for="p in [...chats.projects, ...(chats.project ? [{ id: '', name: t('noProject') }] : [])]" :key="p.id" type="button" role="menuitemradio" tabindex="-1" :aria-checked="(chats.project?.id || '') === p.id" @click="into(p.id)"><span>{{ p.name }}</span><Ic v-if="chats.project?.id === p.id" n="check" /></button>
              <button type="button" role="menuitem" tabindex="-1" class="make" @click="makeProject"><Ic n="plus" />{{ t("newProject") }}</button>
            </div>
            <span v-if="more" class="more" aria-hidden="true"><Ic n="chevron" /></span>
          </div>
          <span v-if="open && tip" ref="tipBox" class="tip" :style="tip.style" aria-hidden="true"><b>{{ tip.name }}</b>{{ tip.words }}</span>
          <input v-if="can?.files" ref="picker" type="file" hidden multiple :accept="ACCEPT" @change="attach($event.target.files)">
        </div>
        <SlashMenu v-if="slashOpen" :items="slash" :at="slashAt" :style="{ maxHeight: Math.min(tall, 380) + 'px', ...spot }" @pick="command" @point="i => (slashAt = i)" />
        <textarea ref="area" v-model="text" rows="1" :placeholder="t(files.length ? 'placeholderFile' : reply ? 'placeholderReply' : roomy.matches ? 'placeholderSlash' : 'placeholderShort')" :aria-label="t('placeholder')" aria-describedby="cnote" aria-autocomplete="list" :aria-controls="slashOpen ? 'slash' : null" :aria-activedescendant="slashOpen ? 'slash-' + slashAt : null" @keydown="key" @paste="paste" />
        <button v-if="voice" ref="micBtn" type="button" class="micbtn" :aria-label="t('voiceType')" :title="t(member ? 'voiceType' : 'voiceNeeds')" @click="speak"><Ic n="mic" /></button>
        <button v-if="chats.live" type="button" class="sendbtn" :aria-label="t('stop')" :title="t('stop')" @click="chats.stop()"><Ic n="stop" /></button>
        <button v-else type="submit" class="sendbtn" :disabled="!ready" :aria-label="t('send')" :title="t('send')"><Ic n="send" /></button>
      </div>
    </div>
    <p id="cnote" :class="['cnote', { bad: excess > 0 }]" role="status">{{ note }}</p>
  </form>
</template>
