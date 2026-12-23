<script setup>
/* Beside the chat: a longer piece of code, the lesson notes behind an answer, or the text of an attached file. */
import { computed, ref } from "vue";
import Ic from "./Ic.vue";
import { render, paint } from "../lib/markdown.js";
import { kalamLink } from "../lib/kalam.js";
import { useSettings } from "../stores/settings.js";
import { LESSONS_OPEN, NIRAL_STACK } from "../config.js";
import { partName } from "../lib/part.js";
import { t } from "../i18n.js";
const props = defineProps({ panel: { type: Object, required: true }, message: { type: Object, default: null } });
const emit = defineEmits(["close"]);
const settings = useSettings();
/* read from the message itself, so code that is still being written keeps growing here */
const code = computed(() => (props.panel.kind === "code" && props.message ? render(props.message.content).codes[props.panel.i] : null));
const lines = computed(() => (code.value ? code.value.code.replace(/\n+$/, "").split("\n").length : 0));
const lesson = computed(() => props.panel.lesson), file = computed(() => props.panel.file);
const title = computed(() => (file.value ? file.value.name : lesson.value ? (settings.lang === "ta" && lesson.value.titleTa) || lesson.value.title : code.value?.lang.file || t("code")));
const copied = ref(false);
async function copy() { try { await navigator.clipboard.writeText(code.value.code); copied.value = true; setTimeout(() => { copied.value = false; }, 1600); } catch { /* the browser refused */ } }
function download() {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([code.value.code.replace(/\n*$/, "\n")], { type: "text/plain" }));
  a.download = code.value.lang.file;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
</script>
<template>
  <aside class="panel" :aria-label="title">
    <header>
      <div><h2>{{ title }}</h2><p v-if="code">{{ message?.busy ? t("writing") : [code.lang.name, t("lines", { n: lines })].filter(Boolean).join(" · ") }}</p><p v-else-if="lesson">{{ t("lessonFrom", { course: lesson.courseName }) }}</p><p v-else-if="file?.part">{{ partName(file.part) }}</p></div>
      <button type="button" class="iconbtn" data-close :aria-label="t('closePanel')" @click="emit('close')"><Ic n="close" /></button>
    </header>
    <template v-if="code">
      <pre class="panelcode" tabindex="0"><code v-html="paint(code.code, code.lang.id)" /></pre>
      <footer>
        <a v-if="code.lang.kalam && !message?.busy" class="btn small" :href="kalamLink(code.lang.kalam, code.code)" target="_blank" rel="noopener"><Ic n="play" />{{ t("kalam") }}</a>
        <button type="button" class="btn quiet small" @click="copy"><Ic :n="copied ? 'check' : 'copy'" />{{ copied ? t("copied") : t("copy") }}</button>
        <button type="button" class="btn quiet small" :disabled="message?.busy" @click="download"><Ic n="save" />{{ t("download") }}</button>
      </footer>
    </template>
    <div v-else-if="file" class="panelbody"><p class="quiet">{{ t("fileText") }}</p><div class="filetext" tabindex="0">{{ file.text }}</div></div>
    <template v-else-if="lesson">
      <div class="panelbody"><p class="quiet">{{ t("lessonNote") }}</p><div class="prose" lang="en" v-html="render(lesson.text).html" /></div>
      <footer><a v-if="LESSONS_OPEN && lesson.href" class="btn small" :href="NIRAL_STACK + '#' + lesson.href" target="_blank" rel="noopener">{{ t("lessonWhole") }}</a><p v-else class="quiet">{{ t("lessonSoon") }}</p></footer>
    </template>
  </aside>
</template>
