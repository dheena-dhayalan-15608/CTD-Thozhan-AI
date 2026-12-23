<script setup>
/* Settings of a signed-in learner, one section at a time. Agents, connectors and plugins get a section here when they
   are built. */
import { computed, nextTick, ref } from "vue";
import Modal from "./Modal.vue";
import Ic from "./Ic.vue";
import SideIcon from "./SideIcon.vue";
import AccountPanel from "./AccountPanel.vue";
import MemoryPanel from "./MemoryPanel.vue";
import SkillsPanel from "./SkillsPanel.vue";
import { t } from "../i18n.js";
const props = defineProps({ section: { type: String, default: "account" }, draft: { type: String, default: "" }, can: { type: Object, default: null } });
const emit = defineEmits(["close", "removeall", "changed"]);
const now = ref(props.section), tabs = ref(null);
const sections = computed(() => ["account", ...(props.can?.memory ? ["memory"] : []), ...(props.can?.skills ? ["skills"] : [])]);
function move(e) {
  const i = sections.value.indexOf(now.value), n = sections.value.length;
  const to = { ArrowDown: i + 1, ArrowRight: i + 1, ArrowUp: i - 1, ArrowLeft: i - 1, Home: 0, End: n - 1 }[e.key];
  if (to === undefined) return;
  e.preventDefault();
  now.value = sections.value[(to + n) % n];
  nextTick(() => tabs.value.querySelector('[aria-selected="true"]').focus());
}
</script>
<template>
  <Modal :title="t('settings')" wide @close="emit('close')">
    <div class="settings">
      <div ref="tabs" class="settabs" role="tablist" :aria-label="t('settings')" @keydown="move">
        <button v-for="s in sections" :id="'tab-' + s" :key="s" type="button" role="tab" :aria-selected="now === s" aria-controls="setpanel" :tabindex="now === s ? 0 : -1" @click="now = s"><Ic v-if="s === 'account'" n="user" /><SideIcon v-else :n="s === 'skills' ? 'skill' : s" />{{ t(s) }}</button>
      </div>
      <section id="setpanel" class="setpanel" role="tabpanel" :aria-labelledby="'tab-' + now">
        <AccountPanel v-if="now === 'account'" @removeall="emit('removeall')" />
        <MemoryPanel v-else-if="now === 'memory'" :draft="draft" />
        <SkillsPanel v-else :listed="can.skills" @changed="emit('changed')" />
      </section>
    </div>
  </Modal>
</template>
