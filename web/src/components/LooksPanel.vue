<script setup>
/* How the site looks, and its languages. */
import Ic from "./Ic.vue";
import { useSettings } from "../stores/settings.js";
import { t } from "../i18n.js";
defineProps({ voice: Boolean });
const settings = useSettings();
</script>
<template>
  <ul class="looks boxed">
    <li><button type="button" role="switch" :aria-checked="settings.theme === 'dark'" @click="settings.toggleTheme()"><span>{{ t("dark") }}</span><i aria-hidden="true" /></button></li>
    <li><button type="button" role="switch" :aria-checked="settings.doodles" @click="settings.toggleDoodles()"><span>{{ t("doodles") }}</span><i aria-hidden="true" /></button></li>
    <li class="choose"><Ic n="globe" /><span id="site-lang"><b>{{ t("setLang") }}</b></span>
      <span class="speaks" v-radios role="radiogroup" aria-labelledby="site-lang"><button v-for="[l, name] in [['en', 'English'], ['ta', 'தமிழ்']]" :key="l" type="button" role="radio" :lang="l" :aria-checked="settings.lang === l" @click="settings.chooseLang(l)">{{ name }}</button></span></li>
    <li v-if="voice" class="choose"><Ic n="mic" /><span id="voice-row"><b>{{ t("voiceType") }}</b><small>{{ t("voiceRow") }}</small></span>
      <span class="speaks" v-radios role="radiogroup" aria-labelledby="voice-row"><button v-for="[l, name] in [['en', 'English'], ['ta', 'தமிழ்']]" :key="l" type="button" role="radio" :lang="l" :aria-checked="settings.voiceLang === l" @click="settings.setVoiceLang(l)">{{ name }}</button></span></li>
  </ul>
</template>
