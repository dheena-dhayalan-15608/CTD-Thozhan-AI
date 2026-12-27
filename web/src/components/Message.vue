<script setup>
/* One message. Amen's text is Markdown and is drawn again as it arrives, at most once per frame. */
import { computed, nextTick, onBeforeUnmount, ref, watch } from "vue";
import Face from "./Face.vue";
import Ic from "./Ic.vue";
import Machine from "./Machine.vue";
import Thinking from "./Thinking.vue";
import { render, PANEL_LINES } from "../lib/markdown.js";
import { useChats } from "../stores/chats.js";
import { useSettings } from "../stores/settings.js";
import { useNotebook } from "../stores/notebook.js";
import { useTranslate } from "../stores/translate.js";
import { partName } from "../lib/part.js";
import { clock } from "../lib/when.js";
import { t } from "../i18n.js";
const props = defineProps({ m: { type: Object, required: true }, index: { type: Number, required: true }, last: Boolean, mode: { type: String, default: "answer" }, memory: Boolean, notes: Boolean, question: { type: String, default: "" } });
const emit = defineEmits(["code", "lesson", "autocode", "signin", "report", "file", "remember", "note"]);
const chats = useChats(), settings = useSettings(), book = useNotebook(), tl = useTranslate();

/* an answer kept in Notes, with the addresses of the web pages it names */
const forNote = computed(() => props.m.content + (props.m.web?.length ? "\n\n" + t("fromWeb") + ":\n" + props.m.web.map(w => `- [${w.n}] ${w.url}`).join("\n") : ""));
const kept = computed(() => (props.notes && !props.m.busy ? book.notes.find(n => n.text.startsWith(props.m.content))?.id : "") || ""), noRoom = ref(false);
function keep() { if (kept.value) return emit("note", kept.value); noRoom.value = !book.add(props.question.trim().split("\n")[0], forNote.value); }

/* chats from before times were kept have none */
const time = computed(() => (props.m.at ? { iso: new Date(props.m.at).toISOString(), text: clock(props.m.at, settings.lang) } : null));

const shown = ref(props.m.content);
let frame = 0;
watch(() => props.m.content, v => { cancelAnimationFrame(frame); if (!props.m.busy) shown.value = v; else frame = requestAnimationFrame(() => { shown.value = v; }); });
watch(() => props.m.busy, () => { cancelAnimationFrame(frame); shown.value = props.m.content; });
onBeforeUnmount(() => cancelAnimationFrame(frame));
const out = computed(() => (props.m.role === "assistant" ? (settings.lang, render(shown.value, props.m.web)) : null));

/* in Tamil, once it is all there; what is kept, saved in Notes and sent on stays the original */
const original = ref(false), prose = ref(null);
const inTamil = computed(() => (props.m.busy || !props.m.content ? "" : props.m.role === "user" ? tl.was(props.m.content) && tl.tr(props.m.content) : tl.wasHtml(out.value.html) && tl.trHtml(out.value.html)) || "");
/* what is copied is what is seen, but a long program is only a button there */
const seen = () => (inTamil.value && !original.value && !out.value.codes.length ? prose.value.innerText : props.m.content);

/* the first long piece of code in a new answer opens beside it, on screens with the room */
let offered = !props.m.busy;
watch(out, o => {
  if (offered || !o || !props.m.busy) return;
  const i = o.codes.findIndex(c => c.code.split("\n").length > PANEL_LINES);
  if (i >= 0) { offered = true; emit("autocode", i); }
});

/* Helplines, the most fitting first. When something fails before a child's message was checked, nobody has looked at
   what it says, so the numbers are shown with the error. "declined" means that it was checked. */
const lines = computed(() => (props.m.help === "abuse" ? ["1098", "112", "14416"] : ["14416", "1098", "112"]));
const unchecked = computed(() => settings.age !== "adult" && props.m.error !== "declined" && !props.m.content);

const copied = ref(false);
async function put(text, done) { try { await navigator.clipboard.writeText(text); done(true); setTimeout(() => done(false), 1600); } catch { /* the browser refused */ } }
function click(e) {
  const b = e.target.closest("[data-act]");
  if (!b) return;
  const i = Number(b.dataset.i);
  if (b.dataset.act === "open") emit("code", i);
  else put(out.value.codes[i].code, on => { b.textContent = on ? t("copied") : t("copy"); });
}

/* in a quiz, A) B) C) D) can be tapped */
const options = computed(() => {
  if (props.mode !== "quiz" || !props.last || props.m.busy || props.m.role !== "assistant") return [];
  const list = [...props.m.content.matchAll(/^\s*(?:[-*]\s+)?\**([A-D])\**[).]\s*\S/gm)].map(x => x[1]);
  return list.length >= 2 && new Set(list).size === list.length ? list : [];
});

const editing = ref(false), draft = ref(""), box = ref(null);
function startEdit() { draft.value = props.m.content; editing.value = true; nextTick(() => box.value?.focus()); }
function saveEdit() { if (!draft.value.trim()) return; editing.value = false; chats.edit(props.index, draft.value); }
</script>
<template>
  <article v-if="m.role === 'user'" class="msg mine">
    <header class="by"><h3>{{ t("you") }}</h3><time v-if="time" :datetime="time.iso">{{ time.text }}</time><Face /></header>
    <form v-if="editing" class="editbox" @submit.prevent="saveEdit" @keydown.esc="editing = false">
      <textarea ref="box" v-model="draft" rows="4" maxlength="8000" :aria-label="t('edit')" />
      <div><button type="button" class="btn quiet small" @click="editing = false">{{ t("cancel") }}</button><button class="btn small" :disabled="!draft.trim()">{{ t("save") }}</button></div>
    </form>
    <template v-else>
      <div v-if="m.files?.length" class="files"><button v-for="(f, i) in m.files" :key="i" type="button" class="filechip" :title="t('fileSee', { name: f.name })" @click="emit('file', f)"><Ic n="file" /><span><b>{{ f.name }}</b><small v-if="f.part">{{ partName(f.part) }}</small></span></button></div>
      <div class="bubble">{{ (!original && inTamil) || m.content }}</div>
      <Machine v-if="inTamil" v-model="original" short />
      <div class="acts"><button v-if="memory" type="button" @click="emit('remember', m.content)"><Ic n="remember" />{{ t("remember") }}</button><button v-if="!chats.live" type="button" @click="startEdit"><Ic n="edit" />{{ t("edit") }}</button></div>
    </template>
  </article>
  <article v-else class="msg amen" :aria-busy="!!m.busy">
    <header class="by"><img src="/logo-mark.svg" alt="" width="34" height="34"><h3>{{ t("amen") }}</h3><time v-if="time" :datetime="time.iso">{{ time.text }}</time></header>
    <div v-if="m.content" ref="prose" class="prose" @click="click" v-html="(!original && inTamil) || out.html" />
    <Machine v-if="inTamil" v-model="original" />
    <Thinking v-if="m.busy && !m.content" :mode="mode" :searching="!!m.searching" />
    <template v-if="!m.busy">
      <div v-if="options.length" class="quizrow"><button v-for="o in options" :key="o" type="button" :aria-label="t('quizAnswer', { x: o })" @click="chats.send(o)">{{ o }}</button></div>
      <div v-if="m.help" class="notice help" role="alert">
        <p><b>{{ t("help_" + m.help) }}</b></p>
        <ul class="lines"><li v-for="n in lines" :key="n"><a :href="'tel:' + n">{{ n }}</a> {{ t("line_" + n) }}</li></ul>
        <p>{{ t("helpAdult") }}</p>
      </div>
      <div v-else-if="m.error" class="notice bad" role="alert"><p>{{ t("e_" + m.error) }}</p>
        <button v-if="m.error === 'limit_guest' || m.error === 'sign_in'" type="button" class="btn small" @click="emit('signin')">{{ t("signIn") }}</button>
        <button v-else-if="last && m.content" type="button" class="btn small" @click="chats.resume()">{{ t("more") }}</button>
        <button v-else-if="last && !/^(limit_|declined)/.test(m.error)" type="button" class="btn small" @click="chats.retry()">{{ t("retry") }}</button>
        <div v-if="unchecked" class="unchecked"><p>{{ t("helpUnsure") }}</p><ul class="lines"><li v-for="n in lines" :key="n"><a :href="'tel:' + n">{{ n }}</a> {{ t("line_" + n) }}</li></ul></div>
      </div>
      <div v-else-if="m.cut || m.stopped" class="notice"><p>{{ m.stopped ? t("stopped") : t("cut") }}</p><button v-if="last" type="button" class="btn quiet small" @click="chats.resume()">{{ t("more") }}</button></div>
      <p v-if="m.asked && m.content" class="sources"><span>{{ t("cuAsked", { name: m.asked }) }}</span></p>
      <div v-if="m.web?.length && m.content" class="sources"><span>{{ t("fromWeb") }}</span><a v-for="w in m.web" :key="w.n" :href="w.url" :title="w.title" target="_blank" rel="noopener noreferrer nofollow"><b>{{ w.n }}</b>{{ w.site }}</a></div>
      <div v-if="m.sources?.length && m.content" class="sources"><span>{{ t("related") }}</span><button v-for="s in m.sources" :key="s.id" type="button" @click="emit('lesson', s)"><Ic n="book" />{{ (settings.lang === "ta" && s.titleTa) || s.title }}</button></div>
      <div v-if="m.content" class="acts"><button type="button" @click="put(seen(), v => (copied = v))"><Ic :n="copied ? 'check' : 'copy'" />{{ copied ? t("copied") : t("copy") }}</button><button v-if="notes" type="button" @click="keep"><Ic :n="kept ? 'check' : 'note'" />{{ t(kept ? "noteKept" : "noteKeep") }}</button><button v-if="last && !m.error && !m.cut && !m.stopped" type="button" @click="chats.retry()"><Ic n="retry" />{{ t("retry") }}</button><button type="button" @click="emit('report')"><Ic n="flag" />{{ t("report") }}</button></div>
      <p v-if="noRoom" class="bad" role="alert">{{ t("notesFull") }}</p>
    </template>
  </article>
</template>
