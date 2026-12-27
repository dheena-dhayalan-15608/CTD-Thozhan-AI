<script setup>
/* Under what a machine translated: that it did, and the way to the original and back. v-model is true while the original is shown. */
import Ic from "./Ic.vue";
import { t } from "../i18n.js";
const original = defineModel({ type: Boolean });
defineProps({ short: Boolean });
</script>
<template>
  <p class="machine"><Ic n="globe" /><span v-if="!short && !original">{{ t("trMachine") }}</span><button type="button" class="linkbtn" @click="original = !original">{{ t(original ? "trSeeTamil" : "trSeeOriginal") }}</button></p>
</template>
