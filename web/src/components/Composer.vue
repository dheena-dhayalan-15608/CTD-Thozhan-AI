<script setup>
/* The message box, on one line: a + for how Amen should help, files, skills and web search, then the text, then send or
   stop. What is chosen in the + menu shows as a chip above the text, where it can be taken off again. */
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from "vue";
import Ic from "./Ic.vue";
import SideIcon from "./SideIcon.vue";
import ChoiceIcon from "./ChoiceIcon.vue";
import { useChats } from "../stores/chats.js";
import { account } from "../account.js";
import { MODES, MAX_QUESTION } from "../config.js";
import { useMemory } from "../stores/memory.js";
import { useSettings } from "../stores/settings.js";
import { ACCEPT, readFile, size } from "../lib/files.js";
import { partName } from "../lib/part.js";
import { t } from "../i18n.js";
const props = defineProps({ reply: Boolean, web: Boolean, can: { type: Object, default: null } });
const emit = defineEmits(["sent", "file", "signin", "page", "newproject"]);
const chats = useChats(), settings = useSettings(), memory = useMemory();
const text = ref(""), area = ref(null), open = ref(false), root = ref(null), plusBtn = ref(null), picker = ref(null);
const excess = computed(() => text.value.length - MAX_QUESTION);
const ready = computed(() => account.ready && !!text.value.trim() && !reading.value && excess.value <= 0 && !chats.live && !chats.opening && !chats.openFailed);
const note = computed(() => excess.value > 0 ? t("tooLong", { n: excess.value }) : chats.left === null || chats.left > 3 ? t("caution") : chats.left === 1 ? t("leftOne") : chats.left ? t("left", { n: chats.left }) : t("leftNone"));

function fit() { const a = area.value; if (!a) return; a.style.height = "auto"; a.style.height = Math.min(a.scrollHeight, innerHeight * 0.4) + "px"; }
watch(text, () => nextTick(fit));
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
const skill = computed(() => member.value && (props.can?.skills || []).find(s => s.id === chats.skill));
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

/* What a choice does, in a small box over it, for a mouse or the keyboard. A touch screen shows the words in the list. */
const tip = ref(null);
function hint(e) {
  const b = e.target.closest?.(".plusmenu button"), words = b?.querySelector("small")?.textContent;
  if (!words || !matchMedia("(hover:hover)").matches) { tip.value = null; return; }
  const r = b.getBoundingClientRect(), base = root.value.getBoundingClientRect(), above = r.top - 44 > (document.querySelector(".topbar")?.getBoundingClientRect().bottom || 0);
  tip.value = { words, above, style: { left: r.left - base.left + 10 + "px", top: (above ? r.top - 4 : r.bottom + 4) - base.top + "px" } };
}
function pickSkill(id) { if (needsAccount()) return; chats.skill = chats.skill === id ? "" : id; open.value = false; area.value?.focus(); }

function send() { if (ready.value && chats.send(text.value, files.value.map(chosen))) { text.value = ""; files.value = []; trouble.value = ""; emit("sent"); } }
const touch = matchMedia("(pointer: coarse)");
function key(e) {
  /* isComposing: Enter that finishes a word in a Tamil keyboard is not Send. On a phone, Enter is a new line. */
  if (e.key !== "Enter" || e.shiftKey || e.isComposing || e.keyCode === 229 || touch.matches) return;
  e.preventDefault();
  send();
}
/* one way of helping at a time: a mode takes the place of a skill, and the other way round */
function choose(m) { if (chats.skill) chats.skill = ""; chats.choose(m); open.value = false; area.value?.focus(); }
/* the list opens upwards, and must never reach behind the bar at the top */
const tall = ref(400), over = ref(false), more = ref(false);
/* an arrow at the foot of the list while there is more of it below */
function look() { const m = root.value?.querySelector(".plusmenu"); more.value = !!m && m.scrollHeight - m.scrollTop - m.clientHeight > 12; }
function toggle() {
  open.value = !open.value; choosing.value = false; tip.value = null;
  if (!open.value) return;
  const under = (document.querySelector(".topbar")?.getBoundingClientRect().bottom || 0) + 14;
  tall.value = root.value.getBoundingClientRect().top - under;
  /* on a small screen there is too little room above the box, so there the list covers the box down to the + */
  over.value = tall.value < 300;
  if (over.value) tall.value = plusBtn.value.getBoundingClientRect().top - under;
  nextTick(() => { root.value.querySelector(".plusmenu button")?.focus(); look(); });
}
function move(e) {
  const all = [...root.value.querySelectorAll(".plusmenu button")], i = all.indexOf(document.activeElement);
  const to = { ArrowDown: i + 1, ArrowUp: i - 1, Home: 0, End: all.length - 1 }[e.key];
  if (to !== undefined) { e.preventDefault(); all[(to + all.length) % all.length].focus(); }
  if (e.key === "Escape") { e.stopPropagation(); open.value = false; plusBtn.value.focus(); }
  if (e.key === "Tab") open.value = false;
}
const away = e => { if (open.value && !e.target.closest(".plus")) open.value = false; };
onMounted(() => { document.addEventListener("pointerdown", away); fit(); });
onBeforeUnmount(() => document.removeEventListener("pointerdown", away));
defineExpose({ focus: () => { if (!touch.matches) area.value?.focus({ preventScroll: true }); } });
</script>
<template>
  <form ref="root" class="composer" @submit.prevent="send" @dragover="e => { if (carries(e)) { e.preventDefault(); dragging = true; } }" @dragleave.self="dragging = false" @drop="drop">
    <div :class="['cbox', { dragging }]">
      <div v-if="files.length || reading || skill || chats.mode !== 'answer' || (web && chats.web)" class="files">
        <span v-if="chats.mode !== 'answer'" class="filechip modechip"><ChoiceIcon :n="chats.mode" /><span><b>{{ t("m_" + chats.mode) }}</b></span><button type="button" class="chipx" :aria-label="t('skillStop', { name: t('m_' + chats.mode) })" @click="choose('answer')"><Ic n="close" /></button></span>
        <span v-if="skill" class="filechip skillchip"><ChoiceIcon :n="iconOf(skill)" :name="say(skill, 'name')" /><span><b>{{ say(skill, "name") }}</b></span><button type="button" class="chipx" :aria-label="t('skillStop', { name: say(skill, 'name') })" @click="pickSkill(skill.id)"><Ic n="close" /></button></span>
        <span v-if="web && chats.web" class="filechip"><Ic n="globe" /><span><b>{{ t("webSearch") }}</b></span><button type="button" class="chipx" :aria-label="t('skillStop', { name: t('webSearch') })" @click="chats.web = false"><Ic n="close" /></button></span>
        <span v-for="f in files" :key="f.key" class="filechip"><button type="button" class="chipname" :aria-label="t('fileSee', { name: f.name })" :title="t('fileSee', { name: f.name })" @click="emit('file', chosen(f))"><Ic n="file" /><b>{{ f.name }}</b></button>
          <select v-if="f.parts.length > 1" v-model="f.at" :aria-label="t('filePart', { name: f.name })"><option v-for="(p, i) in f.parts" :key="i" :value="i">{{ partName(p.part) }}</option></select>
          <button type="button" class="chipx" :aria-label="t('fileRemove', { name: f.name })" @click="detach(f.key)"><Ic n="close" /></button></span>
        <span v-if="reading" class="filechip" role="status">{{ t("fileReading") }}</span>
      </div>
      <p v-if="trouble" class="trouble bad" role="alert">{{ trouble }}</p>
      <p v-else-if="files.some(f => f.parts.length > 1)" class="trouble quiet">{{ t("fileLong") }}</p>
      <div class="cbar">
        <div class="plus">
          <button ref="plusBtn" type="button" class="plusbtn" aria-haspopup="menu" :aria-expanded="open" :aria-label="t(can ? 'plus' : 'mode')" :title="t(can ? 'plus' : 'mode')" @click="toggle"><Ic n="plus" /></button>
          <div v-if="open" :class="['plusmenu', { over, sides: can?.skills }]" :style="{ maxHeight: tall + 'px' }" role="menu" :aria-label="t(can ? 'plus' : 'mode')" @keydown="move" @scroll.passive="look(); tip = null" @pointerover="hint" @pointerleave="tip = null" @focusin="hint" @focusout="tip = null">
            <div v-if="can || web" class="menutop">
              <button v-if="can?.files" type="button" role="menuitem" tabindex="-1" class="attach" @click="needsAccount() || picker.click()"><Ic n="clip" /><span><b>{{ t("attach") }}</b><small>{{ t(member ? "attachWhat" : "needAccount") }}</small></span></button>
              <button v-if="web" type="button" role="menuitemcheckbox" tabindex="-1" class="attach" :aria-checked="chats.web" @click="chats.web = !chats.web; open = false; area.focus()"><Ic n="globe" /><span><b>{{ t("webSearch") }}</b><small>{{ t("webHint") }}</small></span></button>
              <button v-if="can?.memory" type="button" role="menuitem" tabindex="-1" class="attach" @click="openPage('memory')"><SideIcon n="memory" /><span><b>{{ t("memory") }}</b><small>{{ t(member ? "memoryHint" : "needAccount") }}</small></span></button>
              <button v-if="can" type="button" role="menuitem" tabindex="-1" class="attach" :aria-expanded="choosing" @click="projectsList"><SideIcon n="project" /><span><b>{{ t("toProject") }}</b><small>{{ !member ? t("needAccount") : chats.project ? t("inProject", { name: chats.project.name }) : t("toProjectHint") }}</small></span><Ic n="chevron" :class="['unfold', { up: choosing }]" /></button>
              <div v-if="choosing" class="pickproject" role="group" :aria-label="t('toProject')">
                <button v-for="p in [...chats.projects, ...(chats.project ? [{ id: '', name: t('noProject') }] : [])]" :key="p.id" type="button" role="menuitemradio" tabindex="-1" :aria-checked="(chats.project?.id || '') === p.id" @click="into(p.id)"><span>{{ p.name }}</span><Ic v-if="chats.project?.id === p.id" n="check" /></button>
                <button type="button" role="menuitem" tabindex="-1" class="manage" @click="makeProject"><span><Ic n="plus" />{{ t("newProject") }}</span></button>
              </div>
            </div>
            <div>
              <h3>{{ t("mode") }}</h3>
              <button v-for="m in MODES" :key="m" type="button" role="menuitemradio" tabindex="-1" :aria-checked="chats.mode === m && !skill" @click="choose(m)"><ChoiceIcon :n="m" /><span><b>{{ t("m_" + m) }}</b><small>{{ t("d_" + m) }}</small></span><Ic v-if="chats.mode === m && !skill" n="check" /></button>
            </div>
            <div v-if="can?.skills">
              <h3><SideIcon n="skill" />{{ t("skills") }}</h3>
              <p v-if="!member" class="needs">{{ t("needAccount") }}</p>
              <button v-for="s in skills" :key="s.id" type="button" role="menuitemradio" tabindex="-1" :aria-checked="chats.skill === s.id" @click="pickSkill(s.id)"><ChoiceIcon :n="iconOf(s)" :name="say(s, 'name')" /><span><b>{{ say(s, "name") }}</b><small>{{ say(s, "about") }}</small></span><Ic v-if="chats.skill === s.id" n="check" /></button>
              <button v-if="member" type="button" role="menuitem" tabindex="-1" class="manage" @click="openPage('skills')"><SideIcon n="settings" /><span>{{ t("skillsManage") }}</span></button>
            </div>
            <span v-if="more" class="more" aria-hidden="true"><Ic n="chevron" /></span>
          </div>
          <span v-if="open && tip" :class="['tip', { above: tip.above }]" :style="tip.style" aria-hidden="true">{{ tip.words }}</span>
          <input v-if="can?.files" ref="picker" type="file" hidden multiple :accept="ACCEPT" @change="attach($event.target.files)">
        </div>
        <textarea ref="area" v-model="text" rows="1" :placeholder="t(files.length ? 'placeholderFile' : reply ? 'placeholderReply' : 'placeholderShort')" :aria-label="t('placeholder')" aria-describedby="cnote" @keydown="key" @paste="paste" />
        <button v-if="chats.live" type="button" class="sendbtn" :aria-label="t('stop')" :title="t('stop')" @click="chats.stop()"><Ic n="stop" /></button>
        <button v-else type="submit" class="sendbtn" :disabled="!ready" :aria-label="t('send')" :title="t('send')"><Ic n="send" /></button>
      </div>
    </div>
    <p id="cnote" :class="['cnote', { bad: excess > 0 }]" role="status">{{ note }}</p>
  </form>
</template>
