<script setup>
/* Who is signed in, and changing one's own name. */
import { computed, nextTick, ref } from "vue";
import Ic from "./Ic.vue";
import { account, named } from "../account.js";
import { request } from "../api.js";
import { t } from "../i18n.js";
defineProps({ editable: Boolean });
const f = ref(null), busy = ref(false), problem = ref(""), saved = ref(false), box = ref(null), opener = ref(null);
const ready = computed(() => f.value.first.trim() && f.value.last.trim() && !busy.value);
function open() { saved.value = false; problem.value = ""; f.value = { first: account.user.first, last: account.user.last }; nextTick(() => box.value.focus()); }
function shut() { f.value = null; nextTick(() => opener.value?.focus()); }
async function save() {
  if (!ready.value) return;
  busy.value = true; problem.value = "";
  try { named(await request("PUT", "/profile", { age: "adult", ...f.value })); saved.value = true; shut(); }
  catch (e) { problem.value = t(e.code === "sign_in" ? "e_sign_in" : e.code === "offline" ? "e_offline" : "profileFailed"); }
  busy.value = false;
}
</script>
<template>
  <section class="profile">
    <span class="face" aria-hidden="true">{{ (account.user.name || account.user.email || "?").slice(0, 1).toUpperCase() }}</span>
    <p><b>{{ t("signedInAs", { name: account.user.name || account.user.email }) }}</b><span class="quiet">{{ account.user.email }}</span></p>
    <button v-if="editable && !f" ref="opener" type="button" class="btn quiet small" @click="open"><Ic n="edit" />{{ t("profileEdit") }}</button>
  </section>
  <p v-if="saved" class="quiet" role="status">{{ t("profileSaved") }}</p>
  <form v-if="f" class="stack" @submit.prevent="save">
    <div class="two">
      <label>{{ t("first") }}<input ref="box" v-model="f.first" autocomplete="given-name" maxlength="80"></label>
      <label>{{ t("last") }}<input v-model="f.last" autocomplete="family-name" maxlength="80"></label>
    </div>
    <p class="quiet">{{ t("profileFixed") }}</p>
    <p v-if="problem" class="bad" role="alert">{{ problem }}</p>
    <div class="pair"><button type="button" class="btn quiet" @click="shut">{{ t("cancel") }}</button><button class="btn" :disabled="!ready">{{ t("done") }}</button></div>
  </form>
</template>
