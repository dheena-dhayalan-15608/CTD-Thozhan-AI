<script setup>
/* Sign in, or who is signed in: at the foot of the side bar on a computer, at the top left on a phone. */
import Face from "./Face.vue";
import { account } from "../account.js";
import { t } from "../i18n.js";
</script>
<template>
  <button type="button" :class="['who', { member: account.user }]"><Face /><span class="who-name">{{ account.user ? account.user.first || account.user.name || account.user.email : t("signIn") }}</span></button>
</template>
