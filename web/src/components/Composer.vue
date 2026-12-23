<script setup>
/* The message box: the text, attached files and a skill, how Amen should help, whether to search the web, and send or stop. */
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from "vue";
import Ic from "./Ic.vue";
import SideIcon from "./SideIcon.vue";
import { useChats } from "../stores/chats.js";
import { account } from "../account.js";
import { MODES, MAX_QUESTION } from "../config.js";
import { useMemory } from "../stores/memory.js";
import { useSettings } from "../stores/settings.js";
import { ACCEPT, readFile, size } from "../lib/files.js";
import { partName } from "../lib/part.js";
import { t } from "../i18n.js";
const props = defineProps({ reply: Boolean, web: Boolean, can: { type: Object, default: null } });
const emit = defineEmits(["sent", "file", "signin"]);
const chats = useChats(), settings = useSettings(), memory = useMemory();
const text = ref(""), area = ref(null), open = ref(""), root = ref(null), modeBtn = ref(null), plusBtn = ref(null), picker = ref(null);
const over = computed(() => text.value.length - MAX_QUESTION);
const ready = computed(() => account.ready && !!text.value.trim() && !reading.value && over.value <= 0 && !chats.live && !chats.opening && !chats.openFailed);
const note = computed(() => over.value > 0 ? t("tooLong", { n: over.value }) : chats.left === null || chats.left > 3 ? t("caution") : chats.left === 1 ? t("leftOne") : chats.left ? t("left", { n: chats.left }) : t("leftNone"));

function fit() { const a = area.value; if (!a) return; a.style.height = "auto"; a.style.height = Math.min(a.scrollHeight, innerHeight * 0.4) + "px"; }
watch(text, () => nextTick(fit));
/* Chatting needs no account; files and skills do. A guest sees them, and choosing one opens the sign-in. */
const member = computed(() => !!account.user);
function needsAccount() { if (member.value) return false; open.value = ""; emit("signin"); return true; }

/* files: { key, name, parts, at }. Only the chosen part of each goes with the question. */
const files = ref([]), reading = ref(0), trouble = ref(""), dragging = ref(false);
const chosen = f => ({ name: f.name, part: f.parts[f.at].part, text: f.parts[f.at].text });
const room = computed(() => (props.can?.files || 0) - files.value.reduce((n, f) => n + Math.max(...f.parts.map(p => size(p.text))), 0));
let nextKey = 1;
async function attach(list) {
  if (needsAccount()) return;
  trouble.value = ""; open.value = "";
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
function pickSkill(id) { if (needsAccount()) return; chats.skill = chats.skill === id ? "" : id; open.value = ""; area.value?.focus(); }

function send() { if (ready.value && chats.send(text.value, files.value.map(chosen))) { text.value = ""; files.value = []; trouble.value = ""; emit("sent"); } }
const touch = matchMedia("(pointer: coarse)");
function key(e) {
  /* isComposing: Enter that finishes a word in a Tamil keyboard is not Send. On a phone, Enter is a new line. */
  if (e.key !== "Enter" || e.shiftKey || e.isComposing || e.keyCode === 229 || touch.matches) return;
  e.preventDefault();
  send();
}
function choose(m) { chats.choose(m); open.value = ""; area.value?.focus(); }
/* the lists open upwards, and must never reach behind the bar at the top */
const tall = ref(400);
function toggle(which) {
  open.value = open.value === which ? "" : which;
  tall.value = modeBtn.value.getBoundingClientRect().top - (document.querySelector(".topbar")?.getBoundingClientRect().bottom || 0) - 14;
  if (open.value) nextTick(() => (root.value.querySelector('.modemenu [aria-checked="true"]') || root.value.querySelector(".modemenu button"))?.focus());
}
function move(e) {
  const all = [...root.value.querySelectorAll(".modemenu button")], i = all.indexOf(document.activeElement);
  const to = { ArrowDown: i + 1, ArrowUp: i - 1, Home: 0, End: all.length - 1 }[e.key];
  if (to !== undefined) { e.preventDefault(); all[(to + all.length) % all.length].focus(); }
  if (e.key === "Escape") { e.stopPropagation(); const b = open.value === "mode" ? modeBtn : plusBtn; open.value = ""; b.value.focus(); }
  if (e.key === "Tab") open.value = "";
}
const away = e => { if (open.value && !e.target.closest(".modewrap")) open.value = ""; };
onMounted(() => { document.addEventListener("pointerdown", away); fit(); });
onBeforeUnmount(() => document.removeEventListener("pointerdown", away));
defineExpose({ focus: () => { if (!touch.matches) area.value?.focus({ preventScroll: true }); } });
</script>
<template>
  <form ref="root" class="composer" @submit.prevent="send" @dragover="e => { if (carries(e)) { e.preventDefault(); dragging = true; } }" @dragleave.self="dragging = false" @drop="drop">
    <div :class="['cbox', { dragging }]">
      <div v-if="files.length || reading || skill" class="files">
        <span v-if="skill" class="filechip skillchip"><SideIcon n="skill" /><span><b>{{ say(skill, "name") }}</b></span><button type="button" class="chipx" :aria-label="t('skillStop', { name: say(skill, 'name') })" @click="pickSkill(skill.id)"><Ic n="close" /></button></span>
        <span v-for="f in files" :key="f.key" class="filechip"><button type="button" class="chipname" :aria-label="t('fileSee', { name: f.name })" :title="t('fileSee', { name: f.name })" @click="emit('file', chosen(f))"><Ic n="file" /><b>{{ f.name }}</b></button>
          <select v-if="f.parts.length > 1" v-model="f.at" :aria-label="t('filePart', { name: f.name })"><option v-for="(p, i) in f.parts" :key="i" :value="i">{{ partName(p.part) }}</option></select>
          <button type="button" class="chipx" :aria-label="t('fileRemove', { name: f.name })" @click="detach(f.key)"><Ic n="close" /></button></span>
        <span v-if="reading" class="filechip" role="status">{{ t("fileReading") }}</span>
      </div>
      <p v-if="trouble" class="trouble bad" role="alert">{{ trouble }}</p>
      <p v-else-if="files.some(f => f.parts.length > 1)" class="trouble quiet">{{ t("fileLong") }}</p>
      <textarea ref="area" v-model="text" rows="1" :placeholder="t(files.length ? 'placeholderFile' : reply ? 'placeholderReply' : 'placeholder')" :aria-label="t('placeholder')" aria-describedby="cnote" @keydown="key" @paste="paste" />
      <div class="cbar">
        <div v-if="can?.files || skills.length" class="modewrap plus">
          <button ref="plusBtn" type="button" class="modebtn plusbtn" aria-haspopup="menu" :aria-expanded="open === 'plus'" :aria-label="t('plus')" :title="t('plus')" @click="toggle('plus')"><Ic n="plus" /></button>
          <div v-if="open === 'plus'" class="modemenu" :style="{ maxHeight: tall + 'px' }" role="menu" :aria-label="t('plus')" @keydown="move">
            <p v-if="!member" class="needs">{{ t("needAccount") }}</p>
            <button v-if="can?.files" type="button" role="menuitem" tabindex="-1" class="attach" @click="needsAccount() || picker.click()"><Ic n="clip" /><span><b>{{ t("attach") }}</b><small>{{ t("attachWhat") }}</small></span></button>
            <h3 v-if="skills.length"><SideIcon n="skill" />{{ t("skills") }}</h3>
            <button v-for="s in skills" :key="s.id" type="button" role="menuitemradio" tabindex="-1" :aria-checked="chats.skill === s.id" @click="pickSkill(s.id)"><span><b>{{ say(s, "name") }}</b><small>{{ say(s, "about") }}</small></span><Ic v-if="chats.skill === s.id" n="check" /></button>
          </div>
          <input ref="picker" type="file" hidden multiple :accept="ACCEPT" @change="attach($event.target.files)">
        </div>
        <div class="modewrap">
          <button ref="modeBtn" type="button" class="modebtn" aria-haspopup="menu" :aria-expanded="open === 'mode'" :aria-label="t('mode') + ' ' + t('m_' + chats.mode)" @click="toggle('mode')">{{ t("m_" + chats.mode) }}<Ic n="chevron" /></button>
          <div v-if="open === 'mode'" class="modemenu" :style="{ maxHeight: tall + 'px' }" role="menu" :aria-label="t('mode')" @keydown="move">
            <button v-for="m in MODES" :key="m" type="button" role="menuitemradio" tabindex="-1" :aria-checked="chats.mode === m" @click="choose(m)"><span><b>{{ t("m_" + m) }}</b><small>{{ t("d_" + m) }}</small></span><Ic v-if="chats.mode === m" n="check" /></button>
          </div>
        </div>
        <button v-if="web" type="button" class="modebtn webbtn" :aria-pressed="chats.web" :aria-label="t('webSearch')" :title="t('webHint')" @click="chats.web = !chats.web; area.focus()"><Ic n="globe" /><span>{{ t("webSearch") }}</span></button>
        <button v-if="chats.live" type="button" class="sendbtn" :aria-label="t('stop')" :title="t('stop')" @click="chats.stop()"><Ic n="stop" /></button>
        <button v-else type="submit" class="sendbtn" :disabled="!ready" :aria-label="t('send')" :title="t('send')"><Ic n="send" /></button>
      </div>
    </div>
    <p id="cnote" :class="['cnote', { bad: over > 0 }]" role="status">{{ note }}</p>
  </form>
</template>
