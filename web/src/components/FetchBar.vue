<script setup>
/* The browser fetching its translator: from A to அ, over the dots of a kolam that are joined as it comes in. at is 0 to 100.
   Before the first bytes and after the last ones nobody knows how long it takes, so the bar moves without a number then. */
import { computed } from "vue";
import { t } from "../i18n.js";
const props = defineProps({ at: { type: Number, default: 0 } });
const known = computed(() => props.at > 0 && props.at < 100), full = computed(() => props.at >= 100);
</script>
<template>
  <section :class="['banner', 'fetchbar', { full, unknown: !known }]">
    <p class="fetch-top"><b role="status">{{ t(full ? "trAlmost" : "trLoading") }}</b><span v-if="known" class="fetch-n" aria-hidden="true">{{ at }}%</span></p>
    <div class="fetch-row">
      <span class="fetch-end" aria-hidden="true" lang="en">A</span>
      <div class="fetch-track" role="progressbar" :aria-label="t('trLoading')" aria-valuemin="0" aria-valuemax="100" :aria-valuenow="known ? at : null"><i :style="{ width: (known ? at : 100) + '%' }" /></div>
      <span class="fetch-end last" aria-hidden="true" lang="ta">அ</span>
    </div>
    <small>{{ t("trOnce") }}</small>
  </section>
</template>
