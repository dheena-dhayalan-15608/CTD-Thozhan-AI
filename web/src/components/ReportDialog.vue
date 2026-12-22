<script setup>
/* Reports one answer to CTD. There is no text box, so that nobody types private details into it. */
import { ref } from "vue";
import Modal from "./Modal.vue";
import { request } from "../api.js";
import { useSettings } from "../stores/settings.js";
import { CONTACT_EMAIL } from "../config.js";
import { t } from "../i18n.js";
const props = defineProps({ question: { type: String, default: "" }, answer: { type: String, required: true } });
const emit = defineEmits(["close"]);
const settings = useSettings(), reason = ref(""), state = ref("");
async function send() {
  if (!reason.value) return;
  state.value = "busy";
  try { await request("POST", "/report", { reason: reason.value, age: settings.age, question: props.question, answer: props.answer }); state.value = "sent"; }
  catch { state.value = "bad"; }
}
</script>
<template>
  <Modal :title="t('report')" @close="emit('close')">
    <template v-if="state === 'sent'"><p role="status">{{ t("reportSent") }}</p><button type="button" class="btn" @click="emit('close')">{{ t("close") }}</button></template>
    <form v-else class="stack" @submit.prevent="send">
      <fieldset class="reasons"><legend>{{ t("reportWhy") }}</legend>
        <label v-for="r in ['wrong', 'unsafe', 'upset', 'other']" :key="r" class="tick"><input v-model="reason" type="radio" name="reason" :value="r"><span>{{ t("r_" + r) }}</span></label>
      </fieldset>
      <p v-if="reason === 'upset'">{{ t("upsetHelp") }} <a href="tel:1098">1098</a></p>
      <p class="quiet">{{ t("reportNote") }}</p>
      <p v-if="state === 'bad'" class="bad" role="alert">{{ t("reportFailed") }} <a :href="'mailto:' + CONTACT_EMAIL">{{ CONTACT_EMAIL }}</a></p>
      <button class="btn" :disabled="!reason || state === 'busy'">{{ t("reportSend") }}</button>
    </form>
  </Modal>
</template>
