<script setup>
/* The bar at the foot of the page. A tab is chosen by a tap or a click, or by dragging the palm leaf that marks the
   current one on to it. The bar goes away while a phone's keyboard is up, so that there is room to write. */
import { computed, onBeforeUnmount, onMounted, ref } from "vue";
import SideIcon from "./SideIcon.vue";
import Ic from "./Ic.vue";
import { account } from "../account.js";
import { t } from "../i18n.js";
const props = defineProps({ tabs: { type: Array, required: true }, now: { type: String, required: true } });
const emit = defineEmits(["go"]);
const ICONS = { chat: "chat", projects: "project", memory: "memory", skills: "skill" };
const row = ref(null), shift = ref(0), dragging = ref(false);
const at = computed(() => props.tabs.indexOf(props.now));
const step = () => row.value.clientWidth / props.tabs.length;
/* the tab the leaf would settle on: a third of the way is enough to reach the next one */
const aim = computed(() => {
  if (!dragging.value) return at.value;
  const d = shift.value / step(), n = Math.abs(d) < 0.34 ? 0 : Math.sign(d) * Math.max(1, Math.round(Math.abs(d)));
  return Math.min(props.tabs.length - 1, Math.max(0, at.value + n));
});

let from = null, justDragged = false;
function down(e) {
  justDragged = false;
  if (e.button || e.target.closest("button")?.dataset.tab !== props.now) return;
  from = { x: e.clientX, id: e.pointerId };
}
function drag(e) {
  if (!from || e.pointerId !== from.id) return;
  const d = e.clientX - from.x;
  if (!dragging.value) { if (Math.abs(d) < 6) return; dragging.value = true; row.value.setPointerCapture(from.id); }
  const w = step();
  shift.value = Math.min((props.tabs.length - 1 - at.value) * w, Math.max(-at.value * w, d));
}
function up() {
  if (!from) return;
  const to = props.tabs[aim.value], moved = dragging.value;
  stop();
  if (moved) { justDragged = true; if (to !== props.now) emit("go", to); }
}
function stop() { from = null; dragging.value = false; shift.value = 0; }
/* the click that ends a drag is not a tap */
function tap(tab) { if (justDragged) { justDragged = false; return; } emit("go", tab); }

const typing = ref(false);
let tallest = 0, width = 0;
function measure() {
  const v = window.visualViewport;
  if (!v) return;
  if (innerWidth !== width) { width = innerWidth; tallest = 0; }
  /* a computer's window that is made shorter is not a keyboard */
  if (innerWidth > 860 && !matchMedia("(pointer:coarse)").matches) { typing.value = false; return; }
  tallest = Math.max(tallest, v.height);
  typing.value = v.height < tallest * 0.75 && /^(TEXTAREA|INPUT)$/.test(document.activeElement?.tagName || "");
}
onMounted(() => { measure(); window.visualViewport?.addEventListener("resize", measure); });
onBeforeUnmount(() => window.visualViewport?.removeEventListener("resize", measure));
</script>
<template>
  <nav v-show="!typing" class="tabbar" :aria-label="t('tabs')">
    <div ref="row" :class="['tabrow', { dragging }]" :style="{ '--n': tabs.length }" @pointerdown="down" @pointermove="drag" @pointerup="up" @pointercancel="stop">
      <span v-if="at >= 0" class="leaf" :style="{ transform: `translateX(calc(${at * 100}% + ${shift}px))` }" aria-hidden="true" />
      <button v-for="(k, i) in tabs" :key="k" type="button" :data-tab="k" :class="{ on: i === aim }" :aria-current="k === now ? 'page' : null" @click="tap(k)"><SideIcon :n="ICONS[k]" /><span>{{ t("tab_" + k) }}</span></button>
    </div>
    <button type="button" :class="['tabme', { on: now === 'settings' }]" :aria-current="now === 'settings' ? 'page' : null" @click="emit('go', 'settings')"><span class="face" aria-hidden="true"><template v-if="account.user">{{ (account.user.name || account.user.email || "?").slice(0, 1).toUpperCase() }}</template><Ic v-else n="user" /></span><span>{{ t(account.user ? "tab_settings" : "tab_signIn") }}</span></button>
  </nav>
</template>
