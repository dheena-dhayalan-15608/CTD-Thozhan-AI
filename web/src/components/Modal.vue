<script setup>
/* A dialog box: the browser's own <dialog>, which keeps focus inside and closes on Esc. */
import { onMounted, onBeforeUnmount, ref } from "vue";
import Ic from "./Ic.vue";
import { t } from "../i18n.js";
defineProps({ title: { type: String, required: true }, wide: Boolean });
const emit = defineEmits(["close"]);
const box = ref(null);
onMounted(() => box.value.showModal());
onBeforeUnmount(() => box.value?.open && box.value.close());
</script>
<template>
  <dialog ref="box" class="modal" :class="{ wide }" aria-labelledby="modal-title" @close="emit('close')" @mousedown.self="emit('close')">
    <div class="modal-in">
      <header><h2 id="modal-title">{{ title }}</h2><button type="button" class="iconbtn" :aria-label="t('close')" @click="emit('close')"><Ic n="close" /></button></header>
      <slot />
    </div>
  </dialog>
</template>
