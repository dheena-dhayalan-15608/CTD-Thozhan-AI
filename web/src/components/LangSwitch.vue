<script setup>
/* The site's language: a small switch with both languages on it. A tap or click chooses one, and so does dragging the leaf that marks
   the current one, as in TabBar.vue. For a keyboard and a screen reader it is a group of two choices. */
import { computed, ref } from "vue";
import { useSettings } from "../stores/settings.js";
import { t } from "../i18n.js";
const settings = useSettings();
const LANGS = [["en", "EN", "EN", "English"], ["ta", "தமிழ்", "த", "தமிழ்"]];      // the words on the switch, those for a phone, and the name
const row = ref(null), shift = ref(0), dragging = ref(false);
const at = computed(() => (settings.lang === "ta" ? 1 : 0)), half = () => row.value.clientWidth / 2;
/* where the leaf would settle: a third of the way is enough */
const aim = computed(() => (dragging.value && Math.abs(shift.value) > half() / 3 ? 1 - at.value : at.value));
let from = null, dragged = false;
function down(e) { dragged = false; if (!e.button) from = { x: e.clientX, id: e.pointerId }; }
function move(e) {
  if (from?.id !== e.pointerId) return;
  if (!(e.buttons & 1)) return stop();      // let go outside the switch, before it was a drag
  const d = e.clientX - from.x;
  if (!dragging.value) { if (Math.abs(d) < 6) return; dragging.value = true; row.value.setPointerCapture(from.id); }
  shift.value = at.value ? Math.max(-half(), Math.min(0, d)) : Math.min(half(), Math.max(0, d));
}
function stop() { from = null; dragging.value = false; shift.value = 0; }
function up() { const to = LANGS[aim.value][0]; dragged = dragging.value; stop(); if (dragged && to !== settings.lang) settings.chooseLang(to); }
/* The click that ends a drag is no tap; one made by a key (detail is 0) is a choice also after a drag. A tap on the current language changes to the other one, as on any switch; the space bar does not. */
function tap(e, lang) { if (dragged) { dragged = false; if (e.detail) return; } settings.chooseLang(e.detail && lang === settings.lang ? LANGS[1 - at.value][0] : lang); }
</script>
<template>
  <span ref="row" v-radios :class="['langswitch', { dragging }]" role="radiogroup" :aria-label="t('setLang')" :title="t('setLang')" @pointerdown="down" @pointermove="move" @pointerup="up" @pointercancel="stop">
    <i :style="{ transform: `translateX(calc(${at * 100}% + ${shift}px))` }" aria-hidden="true" />
    <button v-for="([l, word, short, name], i) in LANGS" :key="l" type="button" role="radio" :lang="l" :aria-label="name" :aria-checked="settings.lang === l" :class="{ on: i === aim }" @click="tap($event, l)"><span class="full">{{ word }}</span><span class="short">{{ short }}</span></button>
  </span>
</template>
