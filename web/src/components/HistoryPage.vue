<script setup>
/* Every chat, newest first: search, open, rename, move to a project, delete. */
import { computed, nextTick, onBeforeUnmount, onMounted, ref } from "vue";
import Ic from "./Ic.vue";
import { useChats } from "../stores/chats.js";
import { byAge } from "../lib/when.js";
import { useTranslate } from "../stores/translate.js";
import { t } from "../i18n.js";
const emit = defineEmits(["open", "dialog"]);
const chats = useChats();
const { tr, was } = useTranslate();
const find = ref(""), menu = ref("");
const shown = computed(() => { const q = find.value.trim().toLocaleLowerCase(); return q ? chats.sorted.filter(c => (c.title + " " + tr(c.title) + " " + (c.messages || []).map(m => m.content).join(" ")).toLocaleLowerCase().includes(q)) : chats.sorted; });
const groups = computed(() => byAge(shown.value));
const projectOf = c => chats.projects.find(p => p.id === c.project)?.name;
function openMenu(id) { menu.value = menu.value === id ? "" : id; if (menu.value) nextTick(() => { const m = document.querySelector(".rowmenu"); m?.scrollIntoView({ block: "nearest" }); m?.querySelector("button")?.focus(); }); }
function away(e) { if (menu.value && !e.target.closest(".chatrow")) menu.value = ""; }
function pick(kind, chat) { menu.value = ""; emit("dialog", { kind, id: chat.id, title: chat.title }); }
function esc(id) { menu.value = ""; document.getElementById("more-" + id)?.focus(); }
onMounted(() => document.addEventListener("pointerdown", away));
onBeforeUnmount(() => document.removeEventListener("pointerdown", away));
</script>
<template>
  <label v-if="chats.list.length > 5" class="find"><Ic n="search" /><input v-model="find" type="search" :placeholder="t('search')" :aria-label="t('search')"></label>
  <p v-if="!chats.list.length" class="quiet">{{ t("noChats") }}</p>
  <p v-else-if="!shown.length" class="quiet" role="status">{{ t("noMatch") }}</p>
  <section v-for="g in groups" :key="g.key" class="chatlist">
    <h3>{{ t(g.key) }}</h3>
    <ul>
      <li v-for="c in g.chats" :key="c.id" class="chatrow" @keydown.esc.stop="esc(c.id)">
        <button type="button" class="chatname" :title="was(c.title)" @click="emit('open', c.id)">{{ tr(c.title) || t("newChat") }}<small v-if="projectOf(c)">{{ tr(projectOf(c)) }}</small></button>
        <button :id="'more-' + c.id" type="button" class="chatmore" :aria-label="t('chatOptions', { title: tr(c.title) })" :aria-expanded="menu === c.id" @click="openMenu(c.id)"><Ic n="more" /></button>
        <div v-if="menu === c.id" class="rowmenu">
          <button v-if="c.messages" type="button" @click="pick('rename', c)"><Ic n="edit" />{{ t("rename") }}</button>
          <button v-if="chats.projects.length" type="button" @click="pick('move', c)"><Ic n="move" />{{ t("moveTo") }}</button>
          <button type="button" class="danger" @click="pick('remove', c)"><Ic n="trash" />{{ t("remove") }}</button>
        </div>
      </li>
    </ul>
  </section>
</template>
