/* Chats, projects, notes and comments in Tamil when the site is in Tamil. The browser's own translator does it (Chrome, Edge
   and Ulaa on a computer, Chrome on newer Android phones), so it is free, quick and private. What is kept is always the
   original: a translation is only shown, and is gone with the page. */
import { defineStore } from "pinia";
import { computed, ref, shallowReactive, watch } from "vue";
import { useSettings } from "./settings.js";
import { english, html, plain } from "../lib/translate.js";

const KEY = "thozhan-translate", PAIR = { sourceLanguage: "en", targetLanguage: "ta" }, MANY = 2000;
const read = () => { try { return localStorage.getItem(KEY) || ""; } catch { return ""; } };
export const useTranslate = defineStore("translate", () => {
  const settings = useSettings(), possible = ref("Translator" in window);
  const choice = ref(read());      // "on", "off", or "" when the learner has not been asked
  /* "" until it is known, "ask" when the browser must first download the translator, "loading", "on" */
  const state = ref(""), got = ref(0), failed = ref(false), needed = ref(false);
  const done = shallowReactive(new Map()), waiting = new Map();
  let translator = null, busy = false;
  const wanted = computed(() => possible.value && settings.lang === "ta" && choice.value !== "off"), on = computed(() => wanted.value && state.value === "on");

  function choose(v) { choice.value = v; try { localStorage.setItem(KEY, v); } catch { /* storage blocked */ } }
  /** From a tap: a browser starts the download only then. */
  async function start() {
    choose("on"); failed.value = false;
    if (translator || state.value === "loading") return;
    state.value = "loading"; got.value = 0;
    try {
      translator = await window.Translator.create({ ...PAIR, monitor(m) { m.addEventListener("downloadprogress", e => { got.value = Math.round(e.loaded * 100); }); } });
      state.value = "on";
    } catch (e) { console.error("The browser's translator did not start:", e?.message); state.value = "ask"; failed.value = true; }
  }
  const stop = () => choose("off");
  watch(wanted, async yes => {
    if (!yes || state.value) return;
    let has; try { has = await window.Translator.availability(PAIR); } catch { has = "unavailable"; }
    if (!wanted.value || state.value) return;      // turned off, or started from Settings, meanwhile
    if (has === "unavailable") possible.value = false;
    else if (has === "available" || (choice.value === "on" && navigator.userActivation?.isActive)) start();
    else state.value = "ask";
  }, { immediate: true });

  async function work() {
    if (busy) return;
    busy = true;
    for (const [key, make] of waiting) {
      let out; try { out = await make(x => translator.translate(x)); } catch { out = null; }
      if (done.size >= MANY) done.clear();
      done.set(key, out);
      waiting.delete(key);      // only now, or the same text would be asked for again while it is on its way
    }
    busy = false;
  }
  function ask(kind, text, make) {
    if (!wanted.value || !text || !english(kind === "h" ? text.replace(/<pre[\s\S]*?<\/pre>|<[^>]*>/g, " ") : text)) return text;
    if (!on.value) { if (!needed.value) queueMicrotask(() => { needed.value = true; }); return text; }
    const key = kind + text;
    if (done.has(key)) return done.get(key) ?? text;
    if (!waiting.has(key)) { waiting.set(key, make); queueMicrotask(work); }
    return text;
  }
  /** The Tamil of a text, or the text itself until it is there, and always when it is not needed or cannot be had. */
  const tr = text => ask("t", text, translate => plain(text, translate));
  const trHtml = source => ask("h", source, translate => html(source, translate));
  /** The original of a text that is shown in Tamil, for a tooltip. */
  const was = text => (tr(text) === text ? null : text);
  const wasHtml = source => (trHtml(source) === source ? null : source);
  return { possible, choice, state, got, failed, needed, wanted, on, start, stop, choose, tr, trHtml, was, wasHtml };
});
