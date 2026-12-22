<script setup>
import { nextTick, onMounted, ref } from "vue";
import Modal from "./Modal.vue";
import { account, showSignIn, signUp, signOut } from "../account.js";
import { useChats } from "../stores/chats.js";
import { useSettings } from "../stores/settings.js";
import { CONTACT_EMAIL } from "../config.js";
import { t } from "../i18n.js";
const emit = defineEmits(["close", "removeall"]);
const chats = useChats(), settings = useSettings();
const tab = ref("in"), boxReady = ref(false), busy = ref(false), sent = ref(""), problem = ref("");
const f = ref({ first: "", last: "", email: "", agree: false });
function mount() {
  if (account.user || !account.available || tab.value !== "in") return;
  boxReady.value = false;
  nextTick(() => {
    const box = document.getElementById("signin-box");
    if (!box) return;
    new MutationObserver((_, o) => {
      const frame = box.querySelector("iframe");
      if (!frame) return;
      o.disconnect();
      frame.addEventListener("load", () => { try { frame.contentDocument.documentElement.setAttribute("data-theme", settings.theme); } catch { /* another address */ } boxReady.value = true; });
    }).observe(box, { childList: true, subtree: true });
    showSignIn("signin-box");
  });
}
onMounted(mount);
function go(k) { tab.value = k; problem.value = ""; mount(); }
async function create() {
  const v = { first: f.value.first.trim(), last: f.value.last.trim(), email: f.value.email.trim() };
  if (!v.first || !v.last || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.email) || !f.value.agree) { problem.value = t("fillAll"); return; }
  problem.value = ""; busy.value = true;
  try { await signUp(v); sent.value = v.email; } catch (e) { problem.value = t(e?.closed ? "signupClosed" : "signupFailed"); }
  busy.value = false;
}
async function leave() { busy.value = true; await chats.leave(); try { await signOut(); } catch { busy.value = false; } }
</script>
<template>
  <Modal :title="settings.age !== 'adult' ? t('onDevice') : account.user ? t('account') : tab === 'in' ? t('signIn') : t('createAccount')" @close="emit('close')">
    <template v-if="settings.age !== 'adult'">
      <p>{{ t("onDeviceText") }}</p>
      <button type="button" class="btn quiet danger" :disabled="!chats.list.length" @click="emit('removeall')">{{ t("deleteAll") }}</button>
    </template>
    <template v-else-if="account.user">
      <p><b>{{ t("signedInAs", { name: account.user.name || account.user.email }) }}</b><br><span class="quiet">{{ account.user.email }}</span></p>
      <p role="status">{{ chats.sync === "bad" ? t("syncBad") : chats.sync === "busy" ? t("syncBusy") : t("syncOk") }}</p>
      <div class="stack">
        <button v-if="chats.guestChats" type="button" class="btn" @click="chats.importGuest()">{{ t("importChats", { n: chats.guestChats }) }}</button>
        <button type="button" class="btn quiet" :disabled="busy" @click="leave">{{ t("signOut") }}</button>
        <button type="button" class="btn quiet danger" :disabled="!chats.list.length" @click="emit('removeall')">{{ t("deleteAll") }}</button>
      </div>
      <p class="quiet">{{ t("deleteAccount") }} <a :href="'mailto:' + CONTACT_EMAIL">{{ CONTACT_EMAIL }}</a></p>
    </template>
    <template v-else-if="!account.available">
      <p>{{ t("noAccounts") }}</p>
      <button type="button" class="btn quiet danger" :disabled="!chats.list.length" @click="emit('removeall')">{{ t("deleteAll") }}</button>
    </template>
    <template v-else-if="tab === 'in'">
      <p>{{ t("signInWhy") }}</p>
      <p v-if="!boxReady" class="quiet" role="status">{{ t("loadingBox") }}</p>
      <div id="signin-box" />
      <button type="button" class="btn quiet" @click="go('up')">{{ t("createAccount") }}</button>
      <button v-if="chats.list.length" type="button" class="btn quiet danger" @click="emit('removeall')">{{ t("deleteAll") }}</button>
    </template>
    <template v-else-if="sent"><h3>{{ t("checkMail") }}</h3><p>{{ t("checkMailText", { email: sent }) }}</p><button type="button" class="btn" @click="go('in')">{{ t("signIn") }}</button></template>
    <form v-else class="stack" novalidate @submit.prevent="create">
      <label>{{ t("first") }}<input v-model="f.first" autocomplete="given-name" maxlength="80"></label>
      <label>{{ t("last") }}<small>{{ t("lastHint") }}</small><input v-model="f.last" autocomplete="family-name" maxlength="80"></label>
      <label>{{ t("email") }}<small>{{ t("emailHint") }}</small><input v-model="f.email" type="email" autocomplete="email" maxlength="200"></label>
      <label class="tick"><input v-model="f.agree" type="checkbox"><span>{{ t("agree") }} <a href="./privacy.html" target="_blank">{{ t("privacy") }}</a></span></label>
      <p v-if="problem" class="bad" role="alert">{{ problem }}</p>
      <button class="btn" :disabled="busy">{{ busy ? t("creating") : t("createAccount") }}</button>
      <button type="button" class="btn quiet" @click="go('in')">{{ t("haveAccount") }}</button>
    </form>
  </Modal>
</template>
