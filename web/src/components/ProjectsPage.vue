<script setup>
/* Every project, as a card with its chats. The sidebar lists them too. */
import SideIcon from "./SideIcon.vue";
import Ic from "./Ic.vue";
import { useChats } from "../stores/chats.js";
import { t } from "../i18n.js";
const emit = defineEmits(["new", "open", "dialog"]);
const chats = useChats();
const inside = id => chats.sorted.filter(c => c.project === id);
</script>
<template>
  <p>{{ t("projectWhat") }}</p>
  <section v-for="p in chats.projects" :key="p.id" class="projectcard">
    <header><SideIcon n="project" /><h3>{{ p.name }}</h3>
      <button type="button" class="iconbtn" :aria-label="t('renameName', { name: p.name })" :title="t('rename')" @click="emit('dialog', { kind: 'renameproject', id: p.id, title: p.name })"><Ic n="edit" /></button>
      <button type="button" class="iconbtn" :aria-label="t('removeName', { name: p.name })" :title="t('remove')" @click="emit('dialog', { kind: 'removeproject', id: p.id, title: p.name })"><Ic n="trash" /></button></header>
    <p v-if="!inside(p.id).length" class="quiet">{{ t("projectEmpty") }}</p>
    <button v-for="c in inside(p.id)" :key="c.id" type="button" class="projectchat" @click="emit('open', c.id)">{{ c.title || t("newChat") }}</button>
    <button type="button" class="projectchat add" :aria-label="t('chatIn', { name: p.name })" @click="emit('new', p.id)"><Ic n="plus" />{{ t("newChat") }}</button>
  </section>
  <button type="button" class="btn" @click="emit('dialog', { kind: 'project' })"><Ic n="plus" />{{ t("newProject") }}</button>
</template>
