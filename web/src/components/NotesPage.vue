<script setup>
/* The learner's own notes: the list, then one note to read or to write. What is typed is kept at once in this browser and
   goes to the account at a pause and when the note is closed. */
import { computed, nextTick, onBeforeUnmount, ref } from "vue";
import Ic from "./Ic.vue";
import { useNotebook, MAX_TITLE, MAX_TEXT } from "../stores/notebook.js";
import { useSettings } from "../stores/settings.js";
import Machine from "./Machine.vue";
import { render } from "../lib/markdown.js";
import { clock } from "../lib/when.js";
import { useTranslate } from "../stores/translate.js";
import { t } from "../i18n.js";
const props = defineProps({ start: { type: String, default: "" } });
const book = useNotebook(), settings = useSettings();
const { tr, trHtml, was, wasHtml } = useTranslate();
const openId = ref(props.start), writing = ref(false), find = ref(""), sure = ref(false), tooBig = ref(false), title = ref(null), list = ref(null);
const note = computed(() => book.notes.find(n => n.id === openId.value) || null);
const bare = s => s.replace(/```[^\n]*\n?|[*_`#>|$]+/g, " ").replace(/\s+/g, " ").trim();
const name = n => n.title.trim() || bare(n.text).slice(0, 60) || t("noteNew");
const start = n => bare(n.text).slice(0, 140);
const shown = computed(() => { const q = find.value.trim().toLocaleLowerCase(); return q ? book.sorted.filter(n => (n.title + " " + tr(name(n)) + " " + n.text + " " + tr(start(n))).toLocaleLowerCase().includes(q)) : book.sorted; });
const out = computed(() => (note.value && !writing.value ? (settings.lang, render(note.value.text, [], { whole: true })) : null));

const original = ref(false), inTamil = computed(() => !!out.value && !!(was(name(note.value)) || wasHtml(out.value.html)));

function open(id, write = false) { openId.value = id; writing.value = write; sure.value = false; tooBig.value = false; original.value = false; if (write) nextTick(() => title.value?.focus()); }
function make() { const id = book.add(); if (id) open(id, true); }
function shut() { const was = openId.value; openId.value = ""; writing.value = false; book.tidy(); book.flush(); nextTick(() => (list.value?.querySelector(`[data-note="${was}"]`) || document.querySelector(".newnote"))?.focus()); }
function type(part, e) { tooBig.value = !book.change(openId.value, { [part]: e.target.value }); if (tooBig.value) e.target.value = note.value[part]; }
function done() { if (!note.value.title.trim() && !note.value.text.trim()) return shut(); writing.value = false; book.flush(); }
function drop() { book.remove(openId.value); shut(); }
async function copy(e) {
  const b = e.target.closest('[data-act="copy"]');
  if (b) try { await navigator.clipboard.writeText(out.value.codes[Number(b.dataset.i)].code); b.textContent = t("copied"); setTimeout(() => { b.textContent = t("copy"); }, 1600); } catch { /* the browser refused */ }
}
onBeforeUnmount(() => { book.tidy(); book.flush(); });
</script>
<template>
  <template v-if="!note">
    <p class="quiet">{{ t("notesWhat") }} <template v-if="!book.saved">{{ t("notesUnsaved") }}</template></p>
    <button type="button" class="btn newnote" :disabled="book.full" @click="make"><Ic n="plus" />{{ t("noteNew") }}</button>
    <p v-if="book.full" class="bad" role="status">{{ t("notesFull") }}</p>
    <label v-if="book.notes.length > 5" class="find"><Ic n="search" /><input v-model="find" type="search" :placeholder="t('notesSearch')" :aria-label="t('notesSearch')"></label>
    <p v-if="!book.notes.length" class="quiet">{{ t("notesEmpty") }}</p>
    <p v-else-if="!shown.length" class="quiet" role="status">{{ t("noMatch") }}</p>
    <ul v-else ref="list" class="notelist">
      <li v-for="n in shown" :key="n.id"><button type="button" :data-note="n.id" @click="open(n.id)"><b :title="was(name(n))">{{ tr(name(n)) }}</b><small>{{ clock(n.at, settings.lang) }}<template v-if="n.title && bare(n.text)"> · {{ tr(start(n)) }}</template></small></button></li>
    </ul>
  </template>
  <template v-else>
    <button type="button" class="backbtn" @click="shut"><Ic n="back" />{{ t("notesAll") }}</button>
    <form v-if="writing" class="stack notewrite" @submit.prevent="done">
      <label>{{ t("noteTitle") }}<input ref="title" :value="note.title" :maxlength="MAX_TITLE" @input="type('title', $event)"></label>
      <label>{{ t("noteText") }}<textarea :value="note.text" rows="14" :maxlength="MAX_TEXT" @input="type('text', $event)" /></label>
      <p v-if="tooBig" class="bad" role="alert">{{ t("notesFull") }}</p>
      <button class="btn">{{ t("done") }}</button>
    </form>
    <article v-else class="noteread">
      <header><h3>{{ original ? name(note) : tr(name(note)) }}</h3><time class="quiet" :datetime="new Date(note.at).toISOString()">{{ clock(note.at, settings.lang) }}</time></header>
      <Machine v-if="inTamil" v-model="original" />
      <div class="prose" @click="copy" v-html="original ? out.html : trHtml(out.html)" />
      <div v-if="!sure" class="notebtns"><button type="button" class="btn quiet" @click="open(note.id, true)"><Ic n="edit" />{{ t("edit") }}</button><button type="button" class="btn quiet danger" @click="sure = true"><Ic n="trash" />{{ t("remove") }}</button></div>
      <div v-else class="notebtns"><span>{{ t("noteDeleteSure") }}</span><button type="button" class="btn quiet" @click="sure = false">{{ t("cancel") }}</button><button type="button" class="btn danger" @click="drop">{{ t("remove") }}</button></div>
    </article>
  </template>
</template>
