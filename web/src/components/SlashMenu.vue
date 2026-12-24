<script setup>
/* The shortcuts that come up when a message starts with "/". The text box keeps the focus; it moves the mark and picks. */
import { nextTick, ref, watch } from "vue";
import Ic from "./Ic.vue";
import SideIcon from "./SideIcon.vue";
import ChoiceIcon from "./ChoiceIcon.vue";
import { t } from "../i18n.js";
const props = defineProps({ items: { type: Array, required: true }, at: { type: Number, required: true } });
const emit = defineEmits(["pick", "point"]);
const box = ref(null);
watch(() => [props.at, props.items], () => nextTick(() => box.value?.children[props.at]?.scrollIntoView({ block: "nearest" })));
</script>
<template>
  <!-- pointerdown would take the focus from the text, and close a phone's keyboard -->
  <ul id="slash" ref="box" class="slash" role="listbox" :aria-label="t('shortcuts')" @pointerdown.prevent>
    <li v-for="(c, i) in items" :id="'slash-' + i" :key="c.id" role="option" :aria-selected="i === at" @pointermove="at !== i && emit('point', i)" @click="emit('pick', c)">
      <SideIcon v-if="c.icon[0] === 'side'" :n="c.icon[1]" /><ChoiceIcon v-else-if="c.icon[0] === 'choice'" :n="c.icon[1]" :name="c.icon[2]" /><Ic v-else :n="c.icon[1]" />
      <b>/{{ c.id }}</b><span>{{ c.words }}</span>
    </li>
  </ul>
</template>
