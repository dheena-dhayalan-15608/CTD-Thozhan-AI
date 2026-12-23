<script setup>
import { computed, nextTick, ref } from "vue";
import Modal from "./Modal.vue";
import Ic from "./Ic.vue";
import { useMemory, MAX_NOTE } from "../stores/memory.js";
import { t } from "../i18n.js";
const props = defineProps({ draft: { type: String, default: "" } });
const emit = defineEmits(["close"]);
const memory = useMemory();
const text = ref(props.draft.replace(/\s+/g, " ").trim().slice(0, MAX_NOTE)), box = ref(null), sure = ref(false);
const full = computed(() => !memory.fits(text.value || "x"));
function add() { if (text.value.trim() && memory.add(text.value)) { text.value = ""; nextTick(() => box.value?.focus()); } }
</script>
<template>
  <Modal :title="t('memory')" @close="emit('close')">
    <p>{{ t("memoryWhat") }} {{ t(memory.saved ? "memoryAccount" : "memoryUnsaved") }}</p>
    <form class="stack" @submit.prevent="add">
      <label>{{ t("memoryAdd") }}<input ref="box" v-model="text" :maxlength="MAX_NOTE" :placeholder="t('memoryExample')" autofocus></label>
      <p v-if="full" class="bad" role="status">{{ t("memoryFull") }}</p>
      <button class="btn" :disabled="!text.trim() || full">{{ t("add") }}</button>
    </form>
    <p v-if="!memory.notes.length" class="quiet">{{ t("memoryEmpty") }}</p>
    <template v-else>
      <label class="tick"><input type="checkbox" :checked="memory.on" @change="memory.use($event.target.checked)"><span>{{ t("memoryUse") }}</span></label>
      <ul :class="['notes', { off: !memory.on }]">
        <li v-for="(n, i) in memory.notes" :key="n.id"><input :value="n.text" :maxlength="MAX_NOTE" :aria-label="t('memoryNote', { n: i + 1 })" @change="memory.change(n.id, $event.target.value)"><button type="button" class="iconbtn" :aria-label="t('memoryDelete', { text: n.text })" :title="t('remove')" @click="memory.remove(n.id)"><Ic n="trash" /></button></li>
      </ul>
      <button v-if="!sure" type="button" class="btn quiet danger" @click="sure = true">{{ t("memoryClear") }}</button>
      <div v-else class="pair"><button type="button" class="btn quiet" @click="sure = false">{{ t("cancel") }}</button><button type="button" class="btn danger" @click="memory.removeAll(); sure = false">{{ t("memoryClear") }}</button></div>
    </template>
  </Modal>
</template>
