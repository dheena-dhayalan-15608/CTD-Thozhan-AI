<script setup>
/* Takes the place of the text while the learner speaks: the language, a line that moves with the voice, the time, then
   finish or cancel. It turns the recording into text and hands that over; it never sends a question by itself. */
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from "vue";
import Ic from "./Ic.vue";
import { start } from "../lib/voice.js";
import { request } from "../api.js";
import { useSettings } from "../stores/settings.js";
import { t } from "../i18n.js";
const props = defineProps({ limit: { type: Number, default: 60 }, shown: { type: Boolean, default: true } });
const emit = defineEmits(["text", "trouble", "close"]);
const settings = useSettings(), stage = ref("asking"), secs = ref(0), levels = ref(Array(32).fill(0)), finish = ref(null), drop = ref(null);
let mic = null, clock = null, gone = false, began = 0;
const time = computed(() => Math.floor(secs.value / 60) + ":" + String(secs.value % 60).padStart(2, "0"));
onMounted(async () => {
  drop.value.focus({ preventScroll: true });      // so that Escape works from the start
  try {
    const m = await start(v => { levels.value = [...levels.value.slice(1), v]; });
    if (gone) return m.cancel();
    mic = m;
    m.onLost(() => done());
    stage.value = "listening";
    began = Date.now();
    clock = setInterval(() => { secs.value = Math.floor((Date.now() - began) / 1000); if (secs.value >= props.limit) done(); }, 250);
    nextTick(() => finish.value?.focus({ preventScroll: true }));
  } catch (e) { fail(e); }
});
/* The microphone is never on while the learner cannot see that it is: when another page or app is opened, it goes off at
   once and what was said so far is written down. */
const hidden = () => { if (document.hidden && stage.value === "listening") done(); };
document.addEventListener("visibilitychange", hidden);
watch(() => props.shown, seen => { if (!seen) stage.value === "asking" ? emit("close") : done(); });
onBeforeUnmount(() => { gone = true; clearInterval(clock); mic?.cancel(); document.removeEventListener("visibilitychange", hidden); });
function fail(e) { if (!gone) emit("trouble", e?.code || "mic_failed"); }
async function done() {
  if (stage.value !== "listening") return;
  stage.value = "writing";
  drop.value?.focus({ preventScroll: true });
  clearInterval(clock);
  try {
    const sound = await mic.stop();
    mic = null;
    const { text } = await request("POST", "/voice", { ...sound, lang: settings.voiceLang, age: settings.age });
    if (!gone) emit("text", text);
  } catch (e) { mic = null; fail(e); }
}
</script>
<template>
  <div class="voice" @keydown.esc.stop.prevent="emit('close')">
    <div class="voicetop">
      <span v-if="stage === 'listening'" class="speaks" v-radios role="radiogroup" :aria-label="t('voiceLang')"><span aria-hidden="true">{{ t("voiceLang") }}</span>
        <button v-for="[l, name] in [['en', 'English'], ['ta', 'தமிழ்']]" :key="l" type="button" role="radio" :lang="l" :aria-checked="settings.voiceLang === l" @click="settings.setVoiceLang(l)">{{ name }}</button></span>
      <span v-else role="status">{{ t(stage === "asking" ? "voiceAsk" : "voiceWriting") }}</span>
    </div>
    <div class="cbar">
      <button ref="drop" type="button" class="plusbtn" :aria-label="t('voiceCancel')" :title="t('voiceCancel')" @click="emit('close')"><Ic n="close" /></button>
      <div :class="['levels', stage]" aria-hidden="true"><i v-for="(v, i) in levels" :key="i" :style="{ transform: `scaleY(${0.14 + v * 0.86})` }" /></div>
      <span class="voicetime" :class="{ last: limit - secs <= 10 }"><span class="gone">{{ t("voiceListening") }}</span>{{ time }}</span>
      <button ref="finish" type="button" class="sendbtn" :disabled="stage !== 'listening'" :aria-label="t('voiceDone')" :title="t('voiceDone')" @click="done"><Ic n="check" /></button>
    </div>
  </div>
</template>
