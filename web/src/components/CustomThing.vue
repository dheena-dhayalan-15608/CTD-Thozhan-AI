<script setup>
/* What a skill, a hook, a plugin or a server holds, in words, so that a learner can see what it does before using it. */
import { useSettings } from "../stores/settings.js";
import { t } from "../i18n.js";
const props = defineProps({ x: { type: Object, required: true }, skills: { type: Array, default: () => [] } });
const settings = useSettings();
function skillName(id) {
  if (id[0] === "#") return props.x.skills?.[Number(id[1])]?.name || "?";
  const s = props.skills.find(k => k.id === id);
  return s ? (settings.lang === "ta" && s.nameTa) || s.name : t("cuSkillGone");
}
const does = h => t("hk_" + h.when) + ": " + (h.then === "mode" ? t("hkMode", { x: t("m_" + h.value) }) : h.then === "skill" ? t("hkSkill", { x: skillName(h.value) }) : h.then === "note" ? t("hkNote") : t("hkAsk", { x: h.value }));
</script>
<template>
  <p v-if="x.kind === 'hook'">{{ does(x) }}</p>
  <pre v-else-if="x.kind === 'skill'" class="guide">{{ x.guide }}</pre>
  <template v-else-if="x.kind === 'plugin'">
    <template v-for="(s, i) in x.skills" :key="'s' + i"><h4>{{ t("skill1") }}: {{ s.name }}</h4><pre class="guide">{{ s.guide }}</pre></template>
    <template v-if="x.hooks.length"><h4>{{ t("cuHooks") }}</h4><ul><li v-for="(h, i) in x.hooks" :key="i">{{ does(h) }}</li></ul></template>
    <template v-if="x.prompts.length"><h4>{{ t("cuPrompts") }}</h4><ul><li v-for="p in x.prompts" :key="p">{{ p }}</li></ul></template>
  </template>
  <template v-else>
    <p class="address">{{ x.url }}</p>
    <ul v-if="x.tools"><li v-for="tool in x.tools" :key="tool.name"><b>{{ tool.name }}</b>: {{ tool.about }}</li></ul>
  </template>
</template>
