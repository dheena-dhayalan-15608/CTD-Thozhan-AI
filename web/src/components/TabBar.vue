<script setup>
/* The bar of the site's parts: down the left side on a computer, along the foot on a phone. A tab is chosen by a tap or a click, or by dragging the palm leaf that marks the
   current one on to it. On a phone, what does not fit is in the sheet that More opens. The bar goes away while a phone's keyboard is up, so that there is room to write. */
import { computed, onBeforeUnmount, onMounted, ref } from "vue";
import Ic from "./Ic.vue";
import SideIcon from "./SideIcon.vue";
import { t } from "../i18n.js";
const props = defineProps({ tabs: { type: Array, required: true }, now: { type: String, required: true }, counts: { type: Object, default: () => ({}) }, rest: { type: Array, default: () => [] }, here: { type: String, default: "" } });
const emit = defineEmits(["go"]);
const ICONS = { chat: "chat", history: "history", projects: "project", notes: "note", planner: "planner", progress: "progress", extensions: "extensions", customize: "customize", connect: "connect", settings: "settings" };
/* the sheet with the other parts of the site, above the bar */
const sheet = ref(false), bar = ref(null);
function pick(tab) { if (tab === "more") sheet.value = !sheet.value; else { sheet.value = false; emit("go", tab); } }
const away = e => { if (sheet.value && !bar.value?.contains(e.target)) sheet.value = false; };
function shut() { if (!sheet.value) return; sheet.value = false; row.value?.querySelector("[data-tab=more]")?.focus(); }
const row = ref(null), shift = ref(0), dragging = ref(false);
const side = matchMedia("(min-width: 861px)"), upright = ref(side.matches);      // the same width as in main.css
const at = computed(() => props.tabs.indexOf(props.now));
const step = () => (upright.value ? row.value.clientHeight : row.value.clientWidth) / props.tabs.length;
const place = e => (upright.value ? e.clientY : e.clientX);
/* the tab the leaf would settle on: a third of the way, and never more than 90 pixels, is enough to reach the next one */
const aim = computed(() => {
  if (!dragging.value) return at.value;
  const w = step(), d = shift.value / w, n = Math.abs(shift.value) < Math.min(w * 0.34, 90) ? 0 : Math.sign(d) * Math.max(1, Math.round(Math.abs(d)));
  return Math.min(props.tabs.length - 1, Math.max(0, at.value + n));
});

let from = null, justDragged = false;
function down(e) {
  justDragged = false;
  if (e.button || e.target.closest("button")?.dataset.tab !== props.now) return;
  from = { p: place(e), id: e.pointerId };
}
function drag(e) {
  if (!from || e.pointerId !== from.id) return;
  if (!(e.buttons & 1)) return stop();      // let go outside the bar, before it was a drag
  const d = place(e) - from.p;
  if (!dragging.value) { if (Math.abs(d) < 6) return; dragging.value = true; row.value.setPointerCapture(from.id); }
  const w = step();
  shift.value = Math.min((props.tabs.length - 1 - at.value) * w, Math.max(-at.value * w, d));
}
function up() {
  if (!from) return;
  const to = props.tabs[aim.value], moved = dragging.value;
  stop();
  if (moved) { justDragged = true; if (to !== props.now) pick(to); }
}
function stop() { from = null; dragging.value = false; shift.value = 0; }
/* the click that ends a drag is not a tap; one made by a key (detail is 0) is a choice also after a drag */
function tap(e, tab) { if (justDragged) { justDragged = false; if (e.detail) return; } pick(tab); }

const typing = ref(false);
let tallest = 0, width = 0;
function measure() {
  const v = window.visualViewport;
  if (!v) return;
  if (innerWidth !== width) { width = innerWidth; tallest = 0; }
  if (upright.value) { typing.value = false; return; }
  tallest = Math.max(tallest, v.height);
  typing.value = v.height < tallest * 0.75 && /^(TEXTAREA|INPUT|IFRAME)$/.test(document.activeElement?.tagName || "");
}
const turned = () => { stop(); sheet.value = false; upright.value = side.matches; measure(); };
onMounted(() => { document.addEventListener("pointerdown", away); side.addEventListener("change", turned); measure(); window.visualViewport?.addEventListener("resize", measure); });
onBeforeUnmount(() => { document.removeEventListener("pointerdown", away); side.removeEventListener("change", turned); window.visualViewport?.removeEventListener("resize", measure); });
</script>
<template>
  <nav v-show="!typing" ref="bar" class="tabbar" :aria-label="t('tabs')" @keydown.esc="shut">
    <ul v-if="sheet" class="sheet"><li v-for="k in rest" :key="k"><button type="button" :aria-current="k === here ? 'page' : null" @click="pick(k)"><SideIcon :n="ICONS[k]" /><span>{{ t("tab_" + k) }}</span></button></li></ul>
    <div class="tabscroll"><div ref="row" :class="['tabrow', { dragging }]" :style="{ '--n': tabs.length }" @pointerdown="down" @pointermove="drag" @pointerup="up" @pointercancel="stop">
      <span v-if="at >= 0" :key="String(upright)" class="leaf" :style="{ transform: `translate${upright ? 'Y' : 'X'}(calc(${at * 100}% + ${shift}px))` }" aria-hidden="true" />
      <button v-for="(k, i) in tabs" :key="k" type="button" :data-tab="k" :class="{ on: i === aim }" :aria-current="k === now ? 'page' : null" :aria-expanded="k === 'more' ? sheet : null" @click="tap($event, k)"><Ic v-if="k === 'more'" n="more" /><SideIcon v-else :n="ICONS[k]" /><span>{{ t("tab_" + k) }}</span><i v-if="counts[k]" class="count"><span class="gone">{{ t(k === "planner" ? "planToday" : k === "projects" ? "spAsking" : k === "customize" ? "cuQueued" : "connNew", { n: counts[k] }) }}</span><span aria-hidden="true">{{ counts[k] > 9 ? "9+" : counts[k] }}</span></i></button>
    </div></div>
    <slot />
  </nav>
</template>
