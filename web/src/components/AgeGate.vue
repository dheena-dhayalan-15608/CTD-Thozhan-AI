<script setup>
/* Asked once, before anything else. The two answers look the same and nothing says what each one leads to, so
   that there is no reason to give a false one. The dialog cannot be closed without an answer. */
import { onMounted, ref } from "vue";
import { useSettings } from "../stores/settings.js";
import { pageLink } from "../config.js";
import { t } from "../i18n.js";
const emit = defineEmits(["done"]);
const settings = useSettings(), box = ref(null);
onMounted(() => box.value.showModal());
function pick(age) { settings.setAge(age); emit("done"); }
</script>
<template>
  <dialog ref="box" class="modal" aria-labelledby="age-title" @cancel.prevent @close="!settings.age && box.showModal()">
    <div class="modal-in">
      <header><h2 id="age-title">{{ t("ageTitle") }}</h2><button type="button" class="langbtn" :lang="settings.lang === 'ta' ? 'en' : 'ta'" @click="settings.chooseLang(settings.lang === 'ta' ? 'en' : 'ta')">{{ t("language") }}</button></header>
      <p>{{ t("whatIs") }}</p>
      <p>{{ t("ageAi") }}</p>
      <p>{{ t("agePrivate") }}</p>
      <h3 id="age-ask">{{ t("ageAsk") }}</h3>
      <div class="ages" role="group" aria-labelledby="age-ask">
        <button type="button" class="btn quiet" @click="pick('minor')">{{ t("ageMinor") }}</button>
        <button type="button" class="btn quiet" @click="pick('adult')">{{ t("ageAdult") }}</button>
      </div>
      <p class="quiet">{{ t("readMore") }} <a :href="pageLink(t('whatCanPage'))" target="_blank">{{ t("whatCan") }}</a> · <a :href="pageLink('safe-use')" target="_blank">{{ t("safeUse") }}</a> · <a :href="pageLink('privacy')" target="_blank">{{ t("privacy") }}</a></p>
    </div>
  </dialog>
</template>
