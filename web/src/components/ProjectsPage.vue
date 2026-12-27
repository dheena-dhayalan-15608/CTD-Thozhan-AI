<script setup>
/* Every project, as a card with its chats, and the Learn Spaces the learner is in. A project can become a space, where
   others see only what is shared in it. */
import { onMounted } from "vue";
import SideIcon from "./SideIcon.vue";
import Ic from "./Ic.vue";
import { useChats } from "../stores/chats.js";
import { useSpaces } from "../stores/spaces.js";
import { useTranslate } from "../stores/translate.js";
import { t } from "../i18n.js";
const props = defineProps({ shared: Boolean });
const emit = defineEmits(["new", "open", "dialog", "space"]);
const chats = useChats(), spaces = useSpaces();
const { tr, was } = useTranslate();
const inside = id => chats.sorted.filter(c => c.project === id), spaceOf = p => spaces.inside.find(s => s.id === p.space);
onMounted(() => { if (props.shared) spaces.load(); });
</script>
<template>
  <p>{{ t("projectWhat") }}</p>
  <section v-for="p in chats.projects" :key="p.id" class="projectcard">
    <header><SideIcon n="project" /><h3 :title="was(p.name)">{{ tr(p.name) }}</h3>
      <button v-if="shared && spaceOf(p)" type="button" class="linkbtn" @click="emit('space', p.space)">{{ t("spOpen") }}</button>
      <!-- a project that has a space keeps it until the list of spaces is really here and says otherwise -->
      <button v-else-if="shared && p.space && spaces.failed" type="button" class="linkbtn" @click="spaces.load()">{{ t("retry") }}</button>
      <span v-else-if="shared && p.space && !spaces.ready" class="quiet">{{ t("spOpening") }}</span>
      <button v-else-if="shared" type="button" class="iconbtn" :aria-label="t('spShareName', { name: tr(p.name) })" :title="t('spShareProject')" @click="emit('dialog', { kind: 'space', project: p.id, title: p.name })"><SideIcon n="space" /></button>
      <button type="button" class="iconbtn" :aria-label="t('renameName', { name: tr(p.name) })" :title="t('rename')" @click="emit('dialog', { kind: 'renameproject', id: p.id, title: p.name })"><Ic n="edit" /></button>
      <button type="button" class="iconbtn" :aria-label="t('removeName', { name: tr(p.name) })" :title="t('remove')" @click="emit('dialog', { kind: 'removeproject', id: p.id, title: p.name })"><Ic n="trash" /></button></header>
    <p v-if="!inside(p.id).length" class="quiet">{{ t("projectEmpty") }}</p>
    <button v-for="c in inside(p.id)" :key="c.id" type="button" class="projectchat" :title="was(c.title)" @click="emit('open', c.id)">{{ tr(c.title) || t("newChat") }}</button>
    <button type="button" class="projectchat add" :aria-label="t('chatIn', { name: tr(p.name) })" @click="emit('new', p.id)"><Ic n="plus" />{{ t("newChat") }}</button>
  </section>
  <button type="button" class="btn" @click="emit('dialog', { kind: 'project' })"><Ic n="plus" />{{ t("newProject") }}</button>
  <section v-if="shared" class="toolset spaces"><h3>{{ t("spaces") }}</h3><p class="quiet">{{ t("spacesWhat") }}</p>
    <p v-if="spaces.failed" class="bad" role="alert">{{ t("spFailed") }} <button type="button" class="linkbtn" @click="spaces.load()">{{ t("retry") }}</button></p>
    <ul v-if="spaces.list.length" class="people"><li v-for="s in spaces.list" :key="s.id"><SideIcon n="space" />
      <span v-if="s.state === 'asked'" class="who-is"><b :title="was(s.name)">{{ tr(s.name) }}</b><small>{{ t("spWaitsForYes") }}</small></span>
      <button v-else type="button" class="who-is" @click="emit('space', s.id)"><b :title="was(s.name)">{{ tr(s.name) }}</b><small>{{ t(s.state === "owner" ? "spYours" : "spMember") }}<template v-if="s.waiting"> · {{ t("spAsking", { n: s.waiting }) }}</template></small></button><Ic v-if="s.state !== 'asked'" n="chevron" class="to" /></li></ul>
    <button type="button" class="btn quiet" @click="emit('dialog', { kind: 'space', title: '' })"><Ic n="plus" />{{ t("spNew") }}</button>
  </section>
</template>
