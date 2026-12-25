<script setup>
/* An invitation to a Learn Space: what it is and who made it, then a question to its owner. */
import { onMounted, ref } from "vue";
import Modal from "./Modal.vue";
import { useSpaces } from "../stores/spaces.js";
import { account } from "../account.js";
import { t } from "../i18n.js";
const emit = defineEmits(["close", "go"]);
const spaces = useSpaces(), { id, code } = spaces.invite, s = ref(null), state = ref(""), say = ref(""), trouble = ref("");
onMounted(async () => { try { s.value = await spaces.call("GET", `/${id}/invite/${code}`); state.value = s.value.state; } catch (e) { state.value = e?.status === 404 ? "bad" : "down"; } });
async function ask() {
  trouble.value = "";
  try { state.value = (await spaces.call("POST", `/${id}/join`, { code, say: say.value })).state; spaces.load(); } catch (e) { trouble.value = t({ space_full: "spFull", spaces_full: "spTooMany", not_found: "spBadLink" }[e?.code] || "spFailed"); }
}
/* an invitation that could not be looked at stays for the next visit */
function shut() { if (state.value !== "down") spaces.dropInvite(); emit("close"); }
</script>
<template>
  <Modal :title="s ? t('spJoinTitle', { name: s.name }) : t('spaces')" @close="shut">
    <p v-if="state === 'bad'">{{ t("spBadLink") }}</p><p v-else-if="state === 'down'" class="bad">{{ t("spFailed") }}</p>
    <p v-else-if="!s" class="quiet" role="status">{{ t("spOpening") }}</p>
    <template v-else>
      <p>{{ t("spJoinWhat", { name: s.owner, n: s.members }) }}</p>
      <template v-if="state === 'in'"><p role="status">{{ t("spAlready") }}</p><button type="button" class="btn" @click="spaces.dropInvite(); emit('go', id)">{{ t("spOpen") }}</button></template>
      <template v-else-if="state === 'asked'"><p role="status">{{ t("spAsked", { name: s.owner }) }}</p><button type="button" class="btn" @click="shut">{{ t("close") }}</button></template>
      <form v-else class="stack" @submit.prevent="ask">
        <p class="quiet">{{ t("spJoinSee", { name: account.user.name || account.user.first }) }}</p>
        <label>{{ t("spSayWho") }}<small>{{ t("spSayWhoHint") }}</small><input v-model="say" maxlength="120" autofocus></label>
        <p v-if="trouble" class="bad" role="alert">{{ trouble }}</p>
        <div class="pair"><button type="button" class="btn quiet" @click="shut">{{ t("cancel") }}</button><button class="btn">{{ t("spAskIn") }}</button></div>
      </form>
    </template>
  </Modal>
</template>
