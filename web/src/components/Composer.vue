<script setup>
/* The message box: the text, how Amen should help, whether to search the web, and send or stop. */
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from "vue";
import Ic from "./Ic.vue";
import { useChats } from "../stores/chats.js";
import { account } from "../account.js";
import { MODES, MAX_QUESTION } from "../config.js";
import { t } from "../i18n.js";
const props = defineProps({ reply: Boolean, web: Boolean });
const emit = defineEmits(["sent"]);
const chats = useChats();
const text = ref(""), area = ref(null), open = ref(false), root = ref(null), modeBtn = ref(null);
const over = computed(() => text.value.length - MAX_QUESTION);
const ready = computed(() => account.ready && !!text.value.trim() && over.value <= 0 && !chats.live && !chats.opening && !chats.openFailed);
const note = computed(() => over.value > 0 ? t("tooLong", { n: over.value }) : chats.left === null || chats.left > 3 ? t("caution") : chats.left === 1 ? t("leftOne") : chats.left ? t("left", { n: chats.left }) : t("leftNone"));

function fit() { const a = area.value; if (!a) return; a.style.height = "auto"; a.style.height = Math.min(a.scrollHeight, innerHeight * 0.4) + "px"; }
watch(text, () => nextTick(fit));
function send() { if (ready.value && chats.send(text.value)) { text.value = ""; emit("sent"); } }
const touch = matchMedia("(pointer: coarse)");
function key(e) {
  /* isComposing: Enter that finishes a word in a Tamil keyboard is not Send. On a phone, Enter is a new line. */
  if (e.key !== "Enter" || e.shiftKey || e.isComposing || e.keyCode === 229 || touch.matches) return;
  e.preventDefault();
  send();
}
function choose(m) { chats.mode = m; open.value = false; area.value?.focus(); }
/* the list opens upwards, and must never reach behind the bar at the top */
const room = ref(400);
function toggle() { open.value = !open.value; room.value = modeBtn.value.getBoundingClientRect().top - (document.querySelector(".topbar")?.getBoundingClientRect().bottom || 0) - 14; if (open.value) nextTick(() => root.value.querySelector('.modemenu [aria-checked="true"]')?.focus()); }
function move(e) {
  const all = [...root.value.querySelectorAll(".modemenu button")], i = all.indexOf(document.activeElement);
  const to = { ArrowDown: i + 1, ArrowUp: i - 1, Home: 0, End: all.length - 1 }[e.key];
  if (to !== undefined) { e.preventDefault(); all[(to + all.length) % all.length].focus(); }
  if (e.key === "Escape") { e.stopPropagation(); open.value = false; modeBtn.value.focus(); }
  if (e.key === "Tab") open.value = false;
}
const away = e => { if (open.value && !root.value.contains(e.target)) open.value = false; };
onMounted(() => { document.addEventListener("pointerdown", away); fit(); });
onBeforeUnmount(() => document.removeEventListener("pointerdown", away));
defineExpose({ focus: () => { if (!touch.matches) area.value?.focus({ preventScroll: true }); } });
</script>
<template>
  <form ref="root" class="composer" @submit.prevent="send">
    <div class="cbox">
      <textarea ref="area" v-model="text" rows="1" :placeholder="reply ? t('placeholderReply') : t('placeholder')" :aria-label="t('placeholder')" aria-describedby="cnote" @keydown="key" />
      <div class="cbar">
        <div class="modewrap">
          <button ref="modeBtn" type="button" class="modebtn" aria-haspopup="menu" :aria-expanded="open" :aria-label="t('mode') + ' ' + t('m_' + chats.mode)" @click="toggle">{{ t("m_" + chats.mode) }}<Ic n="chevron" /></button>
          <div v-if="open" class="modemenu" :style="{ maxHeight: room + 'px' }" role="menu" :aria-label="t('mode')" @keydown="move">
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
