<script setup>
/* A plugin is one zip file: chosen or dropped here, and that is all. name: the plugin that a new version replaces. */
import { nextTick, onMounted, ref } from "vue";
import Ic from "./Ic.vue";
import { sample } from "../lib/plugin.js";
import { useSettings } from "../stores/settings.js";
import { t } from "../i18n.js";
defineProps({ name: { type: String, default: "" }, busy: Boolean, trouble: { type: String, default: "" } });
const emit = defineEmits(["file", "cancel"]);
const settings = useSettings(), picker = ref(null), first = ref(null), over = ref(false);
onMounted(() => nextTick(() => first.value?.focus()));
const carries = e => [...(e.dataTransfer?.types || [])].includes("Files");
function take(file) { picker.value.value = ""; over.value = false; if (file) emit("file", file); }
</script>
<template>
  <section class="stack">
    <h3>{{ t(name ? "cuEdit" : "cuNew_plugin", { name }) }}</h3>
    <p class="quiet">{{ t("cuWhat_plugin") }}</p>
    <button ref="first" type="button" :class="['zipbox', { over }]" :disabled="busy" @click="picker.click()" @dragover="e => { if (carries(e)) { e.preventDefault(); over = true; } }" @dragleave="over = false" @drop="e => { if (carries(e)) { e.preventDefault(); take(e.dataTransfer.files[0]); } }"><Ic n="file" /><b>{{ t(busy ? "cuZipReading" : "cuZipPick") }}</b><small>{{ t("cuZipDrop") }}</small></button>
    <input ref="picker" type="file" hidden accept=".zip,application/zip,application/x-zip-compressed" @change="take($event.target.files[0])">
    <p v-if="trouble" class="bad" role="alert">{{ trouble }}</p>
    <p class="quiet">{{ t("cuZipHow") }} <button type="button" class="linkbtn" @click="sample(settings.lang)">{{ t("cuZipSample") }}</button></p>
    <div class="pair"><button type="button" class="btn quiet" @click="emit('cancel')">{{ t("cancel") }}</button></div>
  </section>
</template>
