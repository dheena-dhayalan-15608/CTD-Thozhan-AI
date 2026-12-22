<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, ref } from "vue";
import Ic from "./Ic.vue";
import { useChats } from "../stores/chats.js";
import { useSettings } from "../stores/settings.js";
import { account } from "../account.js";
import { byAge } from "../lib/when.js";
import { t } from "../i18n.js";
const emit = defineEmits(["new", "open", "close", "dialog"]);
const chats = useChats(), settings = useSettings();
const find = ref(""), menu = ref("");
const shown = computed(() => { const q = find.value.trim().toLocaleLowerCase(); return q ? chats.sorted.filter(c => (c.title + " " + (c.messages || []).map(m => m.content).join(" ")).toLocaleLowerCase().includes(q)) : chats.sorted; });
const groups = computed(() => byAge(shown.value));
function openMenu(id) { menu.value = menu.value === id ? "" : id; if (menu.value) nextTick(() => document.querySelector(".rowmenu button")?.focus()); }
function away(e) { if (menu.value && !e.target.closest(".chatrow")) menu.value = ""; }
function pick(kind, chat) { menu.value = ""; emit("dialog", { kind, id: chat.id, title: chat.title }); }
function esc(id) { menu.value = ""; document.getElementById("more-" + id)?.focus(); }
onMounted(() => document.addEventListener("pointerdown", away));
onBeforeUnmount(() => document.removeEventListener("pointerdown", away));
</script>
<template>
  <aside class="side" :aria-label="t('chats')">
    <div class="side-top">
      <span class="brand"><img src="/logo-mark.webp" alt="" width="36" height="36">{{ t("brand") }}</span>
      <button type="button" class="iconbtn" :aria-label="t('closeMenu')" @click="emit('close')"><Ic n="menu" /></button>
    </div>
    <button type="button" class="newchat" @click="emit('new')"><Ic n="plus" />{{ t("newChat") }}</button>
    <label v-if="chats.list.length > 5" class="find"><Ic n="search" /><input v-model="find" type="search" :placeholder="t('search')" :aria-label="t('search')"></label>
    <nav class="chatlist" :aria-label="t('chats')">
      <p v-if="!chats.list.length" class="quiet">{{ t("noChats") }}</p>
      <p v-else-if="!shown.length" class="quiet" role="status">{{ t("noMatch") }}</p>
      <section v-for="g in groups" :key="g.key">
        <h2>{{ t(g.key) }}</h2>
        <ul>
          <li v-for="c in g.chats" :key="c.id" class="chatrow" @keydown.esc.stop="esc(c.id)">
            <button type="button" class="chatname" :aria-current="c.id === chats.currentId ? 'page' : null" @click="emit('open', c.id)">{{ c.title || t("newChat") }}</button>
            <button :id="'more-' + c.id" type="button" class="chatmore" :aria-label="t('chatOptions', { title: c.title })" :aria-expanded="menu === c.id" @click="openMenu(c.id)"><Ic n="more" /></button>
            <div v-if="menu === c.id" class="rowmenu">
              <button v-if="c.messages" type="button" @click="pick('rename', c)"><Ic n="edit" />{{ t("rename") }}</button>
              <button type="button" class="danger" @click="pick('remove', c)"><Ic n="trash" />{{ t("remove") }}</button>
            </div>
          </li>
        </ul>
      </section>
    </nav>
    <div class="side-foot">
      <button type="button" class="who" @click="emit('dialog', { kind: 'account' })"><span class="face" aria-hidden="true"><template v-if="account.user">{{ (account.user.name || account.user.email || "?").slice(0, 1).toUpperCase() }}</template><Ic v-else n="user" /></span><span class="who-name">{{ account.user ? account.user.name || account.user.email : t(settings.age === "adult" ? "signIn" : "mine") }}</span></button>
      <button type="button" class="iconbtn" :aria-label="t('about')" :title="t('about')" @click="emit('dialog', { kind: 'about' })"><Ic n="info" /></button>
      <button type="button" class="iconbtn" :aria-label="t('theme')" :title="t('theme')" @click="settings.toggleTheme()"><Ic :n="settings.theme === 'dark' ? 'sun' : 'moon'" /></button>
      <button type="button" class="langbtn" :lang="settings.lang === 'ta' ? 'en' : 'ta'" @click="settings.chooseLang(settings.lang === 'ta' ? 'en' : 'ta')">{{ t("language") }}</button>
    </div>
  </aside>
</template>
