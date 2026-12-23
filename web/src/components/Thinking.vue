<script setup>
/* What shows until the first word of an answer: the CTD mark drawing itself in thin lines, as pictures do on the
   other CTD sites, and a line that says what Amen is doing. It changes only when an answer takes longer. */
import { onBeforeUnmount, onMounted, ref } from "vue";
import { t } from "../i18n.js";
defineProps({ mode: { type: String, default: "answer" }, searching: Boolean });
const step = ref(0), timers = [];
onMounted(() => [3000, 7000, 12000].forEach((ms, i) => timers.push(setTimeout(() => { step.value = i + 1; }, ms))));
onBeforeUnmount(() => timers.forEach(clearTimeout));
const line = (mode, n) => (n ? "think" + n : "think_" + mode);
</script>
<template>
  <p class="thinking">
    <svg viewBox="0 0 48 48" width="44" height="44" aria-hidden="true">
      <path class="m1" pathLength="1" d="M32.5 8.3A17 17 0 0 0 8 28.8" />
      <path class="m2" pathLength="1" d="M40.2 17.7A17 17 0 0 1 38.1 32.5L41.5 41L33 37.4A17 17 0 0 1 12.6 35.6" />
      <path class="m3" d="M27.5 12.5c.6 3.6 1.9 4.9 5.5 5.5-3.6.6-4.9 1.9-5.5 5.5-.6-3.6-1.9-4.9-5.5-5.5 3.6-.6 4.9-1.9 5.5-5.5z" />
      <path class="m3 m4" d="M20 23.5c.4 2.3 1.2 3.1 3.5 3.5-2.3.4-3.1 1.2-3.5 3.5-.4-2.3-1.2-3.1-3.5-3.5 2.3-.4 3.1-1.2 3.5-3.5z" />
    </svg>
    <span :key="searching ? 'web' : step">{{ t(searching ? "searching" : line(mode, step)) }}…</span>
  </p>
</template>
