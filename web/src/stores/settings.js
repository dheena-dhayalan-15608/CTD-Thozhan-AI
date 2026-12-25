/* Theme and language. The names of the saved keys are the same as on the other CTD sites. */
import { defineStore } from "pinia";
import { ref, computed, watch } from "vue";
import { setLang } from "../i18n.js";

const read = k => { try { return localStorage.getItem(k); } catch { return null; } };
const write = (k, v) => { try { localStorage.setItem(k, v); } catch { /* storage blocked */ } };

export const useSettings = defineStore("settings", () => {
  const picked = ref(["light", "dark"].includes(read("ztp-theme")) ? read("ztp-theme") : "");
  const media = matchMedia("(prefers-color-scheme: dark)");
  const deviceDark = ref(media.matches);
  media.addEventListener("change", () => { deviceDark.value = media.matches; });
  const theme = computed(() => picked.value || (deviceDark.value ? "dark" : "light"));
  function toggleTheme() {
    picked.value = theme.value === "dark" ? "light" : "dark";
    write("ztp-theme", picked.value);
    document.documentElement.setAttribute("data-theme", picked.value);
  }
  /* the colour of the browser's own bar on a phone */
  watch(theme, v => document.querySelectorAll('meta[name="theme-color"]').forEach(m => { m.content = v === "dark" ? "#1C2422" : "#DCD8D1"; }), { immediate: true });

  const lang = ref("en");
  function chooseLang(l, save = true) {
    lang.value = l === "ta" ? "ta" : "en";
    setLang(lang.value);
    document.documentElement.lang = lang.value;
    if (save) write("eaas-lang", lang.value);
  }
  chooseLang(read("eaas-lang") || (/^ta\b/i.test(navigator.language || "") ? "ta" : "en"), false);

  /* the small drawings behind the page. index.html sets the same mark before the page is drawn. */
  const doodles = ref(read("thozhan-doodles") !== "off");
  watch(doodles, on => { if (on) document.documentElement.removeAttribute("data-doodles"); else document.documentElement.setAttribute("data-doodles", "off"); }, { immediate: true });
  function toggleDoodles() { doodles.value = !doodles.value; write("thozhan-doodles", doodles.value ? "on" : "off"); }

  /* the language spoken in voice typing: the site's own until another is chosen */
  const spoken = ref(read("thozhan-voice-lang")), voiceLang = computed(() => (["en", "ta"].includes(spoken.value) ? spoken.value : lang.value));
  function setVoiceLang(l) { spoken.value = l; write("thozhan-voice-lang", l); }

  const voiceOn = ref(read("thozhan-voice") !== "off");
  function setVoiceOn(on) { voiceOn.value = on; write("thozhan-voice", on ? "on" : "off"); }

  /* "minor", "adult" or "" when not asked yet. Only this answer is kept, and only in this browser. */
  const age = ref(["minor", "adult"].includes(read("thozhan-age")) ? read("thozhan-age") : "");
  function setAge(a) { age.value = a; write("thozhan-age", a); }

  return { voiceOn, setVoiceOn, voiceLang, setVoiceLang, age, setAge, doodles, toggleDoodles, theme, toggleTheme, lang, chooseLang };
});
