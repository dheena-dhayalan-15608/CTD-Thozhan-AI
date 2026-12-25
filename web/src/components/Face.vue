<script>
/* the same as in functions/amen/lib/validate.js */
export const AVATARS = ["owl", "elephant", "peacock", "robot", "tiger"];
</script>
<script setup>
/* A learner's face: one of CTD's five pictures, or the first letter of their name, or a figure for a guest. */
import { computed } from "vue";
import Ic from "./Ic.vue";
import { account } from "../account.js";
const props = defineProps({ show: { type: String, default: null }, name: { type: String, default: "" } });      // name: of another learner
const pic = computed(() => (props.show !== null ? props.show : account.user?.avatar || ""));
const letter = computed(() => (props.name ? [...props.name][0].toUpperCase() : account.user ? (account.user.name || account.user.email || "?").slice(0, 1).toUpperCase() : ""));
</script>
<template>
  <span class="face" aria-hidden="true">
    <svg v-if="AVATARS.includes(pic)" viewBox="0 0 48 48" :data-avatar="pic">
      <g v-if="pic === 'owl'"><path fill="#2F7D6E" d="M0 0h48v48H0z" /><path fill="#B98A52" d="M11 9l8 5h10l8-5-1 13v12a12 12 0 0 1-24 0V22z" /><path fill="#EBD8B0" d="M15 31a9 9 0 0 1 18 0v4a9 9 0 0 1-18 0z" /><circle cx="18" cy="21" r="6.500" fill="#FFF8EA" /><circle cx="30" cy="21" r="6.500" fill="#FFF8EA" /><circle cx="18.500" cy="21.500" r="3" fill="#24302C" /><circle cx="29.500" cy="21.500" r="3" fill="#24302C" /><path fill="#F0A13C" d="M21.500 25h5L24 30z" /><path fill="none" stroke="#B98A52" stroke-width="1.600" stroke-linecap="round" d="M19.500 34l2 1.600 2-1.600M25 34l2 1.600 2-1.600M22 38.500l2 1.600 2-1.600" /></g>
      <g v-else-if="pic === 'elephant'"><path fill="#EBC06A" d="M0 0h48v48H0z" /><ellipse cx="10.500" cy="22" rx="8" ry="10" fill="#7F99B8" /><ellipse cx="37.500" cy="22" rx="8" ry="10" fill="#7F99B8" /><ellipse cx="10.500" cy="22" rx="4.500" ry="6.500" fill="#E9A99B" /><ellipse cx="37.500" cy="22" rx="4.500" ry="6.500" fill="#E9A99B" /><ellipse cx="24" cy="21" rx="11.500" ry="12" fill="#A6BCD6" /><path fill="none" stroke="#A6BCD6" stroke-width="7" stroke-linecap="round" d="M24 27v8.500c0 4 5.500 4.500 6.500 1" /><path fill="none" stroke="#FFF8EA" stroke-width="2.600" stroke-linecap="round" d="M17.500 31c0 2-.7 3.300-2 4M30.800 30.500" /><circle cx="19" cy="21" r="1.900" fill="#24302C" /><circle cx="29" cy="21" r="1.900" fill="#24302C" /><path fill="#C8432F" d="M24 11l2 3.400-2 3.400-2-3.400z" /></g>
      <g v-else-if="pic === 'peacock'"><path fill="#23456E" d="M0 0h48v48H0z" /><g v-for="a in [-64, -32, 0, 32, 64]" :key="a" :transform="`rotate(${a} 24 34)`"><ellipse cx="24" cy="13" rx="6.200" ry="11" fill="#2F9C78" /><circle cx="24" cy="9.500" r="3.700" fill="#F2C85B" /><circle cx="24" cy="9.500" r="2" fill="#23456E" /></g><path fill="#2FA3C4" d="M24 17c4 0 6 2.700 6 6 0 4-1.500 6-1.500 10l5 15h-19l5-15c0-4-1.500-6-1.500-10 0-3.300 2-6 6-6z" /><circle cx="21.700" cy="22.500" r="1.300" fill="#F5F0E4" /><circle cx="26.300" cy="22.500" r="1.300" fill="#F5F0E4" /><circle cx="21.700" cy="22.500" r=".7" fill="#1C2422" /><circle cx="26.300" cy="22.500" r=".7" fill="#1C2422" /><path fill="#F0A13C" d="M22.300 25.300h3.400L24 29z" /></g>
      <g v-else-if="pic === 'robot'"><path fill="#D97B62" d="M0 0h48v48H0z" /><path stroke="#ECE6DA" stroke-width="2.200" stroke-linecap="round" d="M24 13V8" /><circle cx="24" cy="7" r="2.600" fill="#F2C85B" /><path fill="#C9C2B4" d="M6.500 21h4v9h-4zM37.500 21h4v9h-4z" /><path fill="#ECE6DA" d="M15 13h20a4 4 0 0 1 4 4v12a10 10 0 0 1-10 10H13a4 4 0 0 1-4-4V23a10 10 0 0 1 6-10z" /><path fill="#1C2422" d="M17 19h16a3 3 0 0 1 3 3v3a5 5 0 0 1-5 5H15a3 3 0 0 1-3-3v-3a5 5 0 0 1 5-5z" /><circle cx="19" cy="24.500" r="2.500" fill="#8FDCC0" /><circle cx="29" cy="24.500" r="2.500" fill="#8FDCC0" /><path fill="none" stroke="#1C2422" stroke-width="2" stroke-linecap="round" d="M20 34.200c2.500 1.400 5.500 1.400 8 0" /><path fill="#C9C2B4" d="M18 39h12v9H18z" /></g>
      <g v-else><path fill="#7CCBB0" d="M0 0h48v48H0z" /><circle cx="13" cy="14" r="5.500" fill="#E58A2F" /><circle cx="35" cy="14" r="5.500" fill="#E58A2F" /><circle cx="13" cy="14" r="2.600" fill="#5B3017" /><circle cx="35" cy="14" r="2.600" fill="#5B3017" /><circle cx="24" cy="26" r="15" fill="#F09A3E" /><path fill="none" stroke="#5B3017" stroke-width="2.400" stroke-linecap="round" d="M24 11.800v5M19.500 12.800l1 3.400M28.500 12.800l-1 3.400M9.800 24l4.200.8M10.300 29.500l4-.3M38.200 24l-4.200.8M37.700 29.500l-4-.3" /><ellipse cx="20" cy="31" rx="5" ry="4.300" fill="#FFF3DC" /><ellipse cx="28" cy="31" rx="5" ry="4.300" fill="#FFF3DC" /><circle cx="18.300" cy="23" r="2" fill="#24302C" /><circle cx="29.700" cy="23" r="2" fill="#24302C" /><path fill="#C8432F" d="M21.700 27h4.600L24 30z" /><path fill="none" stroke="#5B3017" stroke-width="1.500" stroke-linecap="round" d="M24 30v1.800M24 31.800c-1 1.200-2.300 1.400-3.400.8M24 31.800c1 1.200 2.300 1.400 3.400.8" /></g>
    </svg>
    <template v-else-if="letter">{{ letter }}</template>
    <Ic v-else n="user" />
  </span>
</template>
