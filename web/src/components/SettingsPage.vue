<script setup>
/* Settings: a menu with a search box, and the part that is chosen beside it. A narrow screen shows one of the two at a
   time. Memory, Skills and the Activity log are parts of it that have addresses of their own, because the chat opens them
   too. Without an account there is less: how the site looks, where the chats are kept, and safety. */
import { computed, onBeforeUnmount, onMounted, ref } from "vue";
import AccountPanel from "./AccountPanel.vue";
import ActivityPage from "./ActivityPage.vue";
import Face from "./Face.vue";
import Ic from "./Ic.vue";
import LooksPanel from "./LooksPanel.vue";
import MemoryPanel from "./MemoryPanel.vue";
import ProfilePanel from "./ProfilePanel.vue";
import SideIcon from "./SideIcon.vue";
import SkillsPanel from "./SkillsPanel.vue";
import SpaceMembers from "./SpaceMembers.vue";
import ToolsPanel from "./ToolsPanel.vue";
import { account } from "../account.js";
import { request } from "../api.js";
import { pageLink } from "../config.js";
import { useChats } from "../stores/chats.js";
import { useMemory } from "../stores/memory.js";
import { useSettings } from "../stores/settings.js";
import { useNotebook } from "../stores/notebook.js";
import { usePlanner } from "../stores/planner.js";
import { useProgress } from "../stores/progress.js";
import { useSpaces } from "../stores/spaces.js";
import { useTranslate } from "../stores/translate.js";
import { t } from "../i18n.js";
const props = defineProps({ can: { type: Object, default: null }, part: { type: String, default: "" }, draft: { type: String, default: "" }, back: { type: String, default: "chat" }, inside: Boolean });
const emit = defineEmits(["removeall", "removeaccount", "under18", "page", "open", "changed", "back", "dialog"]);
const settings = useSettings(), chats = useChats(), memory = useMemory(), notebook = useNotebook(), planner = usePlanner(), progress = useProgress(), spaces = useSpaces(), owner = ref(false), kept = ref(null);
/* counted from the Data Store itself, so a learner can see that their things have arrived */
async function count() { if (account.user) try { kept.value = await request("GET", "/saved"); } catch { kept.value = null; } }
onMounted(async () => { await Promise.all([chats.flush(), notebook.flush(), planner.flush(), progress.flush()]); count(); });
/* only for the words about Skills: the server checks again before anything is changed */
onMounted(async () => { if (account.user) try { owner.value = !!(await request("GET", "/skills")).owner; } catch { /* the words are then those for every learner */ } });

const { tr } = useTranslate();
const media = matchMedia("(min-width: 960px)"), roomy = ref(media.matches), turned = () => { roomy.value = media.matches; };      // the same width as in main.css
onMounted(() => media.addEventListener("change", turned));
onBeforeUnmount(() => media.removeEventListener("change", turned));

/* find: more words the search box knows a part by, in both languages */
const PARTS = [
  { id: "profile", icon: "face", when: () => account.user, find: "name picture avatar email password பெயர் படம்" },
  { id: "spaces", icon: "space", when: () => account.user && props.can?.spaces, count: () => spaces.waiting, find: "team members invite link share project people உறுப்பினர்" },
  { id: "tools", icon: "customize", when: () => account.user && props.can, find: "calendar github voice hook plugin mcp server memory on off நாட்காட்டி குரல்" },
  { id: "memory", icon: "memory", when: () => account.user && props.can?.memory, count: () => memory.notes.length, find: "notes remember" },
  { id: "skills", icon: "skill", when: () => account.user && props.can?.skills, find: "guide" },
  { id: "looks", icon: "kolam", when: () => true, find: "dark light theme drawings background tamil english voice speak வெளிச்சம் இருள் தமிழ்" },
  { id: "activity", icon: "activity", when: () => account.user && props.can?.activity, find: "log audit history device" },
  { id: "account", icon: "account", when: () => true, find: "sign out delete chats data saved வெளியேறு நீக்கு" },
  { id: "safety", icon: "safety", when: () => true, find: "age privacy under 18 வயது" }
];
const parts = computed(() => PARTS.filter(p => p.when()));
const shown = computed(() => parts.value.find(p => p.id === props.part || (p.id === "spaces" && props.part.startsWith("space-")))?.id || (roomy.value ? parts.value[0].id : ""));
/* the Learn Space whose members are shown: the one in the address, or the first */
const space = computed(() => (shown.value === "spaces" ? (spaces.inside.find(s => "space-" + s.id === props.part) || spaces.inside[0])?.id || "" : ""));
onMounted(() => { if (props.can?.spaces) spaces.load(); });
/* Back: to the menu when it is not beside the part, otherwise to the page that Settings was opened from */
const to = computed(() => (!roomy.value && props.inside ? "settings" : props.back));
const find = ref(""), norm = s => s.toLocaleLowerCase();
const found = computed(() => { const q = norm(find.value.trim()); return parts.value.filter(p => !q || norm(t("set_" + p.id) + " " + t("setw_" + p.id) + " " + p.find).includes(q)); });
const about = computed(() => (shown.value === "skills" && owner.value ? t("skillsRowOwner") : ["activity", "memory"].includes(shown.value) || (shown.value === "account" && !account.user) ? "" : t("setw_" + shown.value)));
</script>
<template>
  <div :class="['settings', { roomy }]">
    <aside v-if="roomy || !shown" class="setmenu">
      <h2 v-if="!shown">{{ t("settings") }}</h2>
      <p v-if="account.user" class="setwho"><Face /><span><b>{{ account.user.name || account.user.email }}</b><small>{{ account.user.email }}</small></span></p>
      <label class="find"><Ic n="search" /><input v-model="find" type="search" :placeholder="t('setFind')" :aria-label="t('setFind')"></label>
      <nav :aria-label="t('settings')"><ul>
        <li v-for="p in found" :key="p.id"><button type="button" :aria-current="shown === p.id ? 'page' : null" @click="emit('page', ['memory', 'skills', 'activity'].includes(p.id) ? p.id : 'settings/' + p.id)"><Ic v-if="p.icon === 'face'" n="user" /><SideIcon v-else :n="p.icon" /><span>{{ t("set_" + p.id) }}</span><i v-if="p.count?.()" class="tally">{{ p.count() }}</i><Ic v-if="!roomy" n="chevron" class="to" /></button>
          <template v-if="p.id === 'spaces'"><button type="button" class="more-one" :aria-label="t('spNew')" :title="t('spNew')" @click="emit('dialog', { kind: 'space', title: '', stay: true })"><Ic n="plus" /></button>
            <ul v-if="spaces.inside.length" class="branch"><li v-for="s in spaces.inside" :key="s.id"><button type="button" :aria-current="space === s.id ? 'true' : null" @click="emit('page', 'settings/space-' + s.id)"><span>{{ tr(s.name) }}</span><i v-if="s.waiting" class="tally">{{ s.waiting }}</i></button></li></ul></template></li>
      </ul></nav>
      <p v-if="!found.length" class="quiet" role="status">{{ t("setNone") }}</p>
    </aside>
    <div v-if="shown" class="setpart">
      <button type="button" class="backbtn" @click="emit('back', to)"><Ic n="back" />{{ to === "chat" ? t("backToChat") : to === "settings" ? t("backToSettings") : t("backTo", { x: t(to) }) }}</button>
      <header><h2>{{ t("set_" + shown) }}</h2><p v-if="about" class="quiet">{{ about }}</p></header>
      <div v-if="shown === 'profile'" class="ext"><ProfilePanel :editable="!!can?.profile" :pictures="!!can?.avatars" @saved="count" /></div>
      <template v-else-if="shown === 'spaces'">
        <template v-if="space"><SpaceMembers :id="space" @left="emit('page', 'settings/spaces')" /></template>
        <section v-else class="ext"><h3><SideIcon n="space" />{{ t(spaces.failed ? "spaces" : "spNoneYet") }}</h3><p v-if="spaces.failed" class="bad" role="alert">{{ t("spFailed") }} <button type="button" class="linkbtn" @click="spaces.load()">{{ t("retry") }}</button></p><p v-else>{{ t("spacesWhat") }}</p><button type="button" class="btn" @click="emit('dialog', { kind: 'space', title: '', stay: true })"><Ic n="plus" />{{ t("spNew") }}</button></section>
      </template>
      <ToolsPanel v-else-if="shown === 'tools'" :can="can" @page="p => emit('page', p)" />
      <MemoryPanel v-else-if="shown === 'memory'" :key="draft" :draft="draft" />
      <SkillsPanel v-else-if="shown === 'skills'" :listed="can?.skills" @changed="emit('changed')" />
      <LooksPanel v-else-if="shown === 'looks'" :voice="!!(account.user && can?.voice)" />
      <ActivityPage v-else-if="shown === 'activity'" @open="id => emit('open', id)" />
      <div v-else-if="shown === 'account'" class="ext">
        <AccountPanel v-if="account.user" :kept="kept" :closable="!!can?.close" @removeall="emit('removeall')" @removeaccount="emit('removeaccount')" />
        <template v-else>
          <p>{{ t("onDeviceText") }}</p>
          <button type="button" class="btn quiet danger" :disabled="!chats.list.length" @click="emit('removeall')">{{ t("deleteAll") }}</button>
        </template>
      </div>
      <section v-else class="ext setfoot">
        <p v-if="settings.age === 'adult'">{{ t("ageIsAdult") }} <button type="button" class="linkbtn" @click="emit('under18')">{{ t("ageSwitch") }}</button></p><p v-else>{{ t("ageIsMinor") }}</p>
        <p><a :href="pageLink('safe-use')" target="_blank">{{ t("safeUse") }}</a> · <a :href="pageLink('privacy')" target="_blank">{{ t("privacy") }}</a></p>
      </section>
    </div>
  </div>
</template>
