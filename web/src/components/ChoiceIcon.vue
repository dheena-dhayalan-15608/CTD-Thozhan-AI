<script setup>
/* One icon for each way of helping and each of CTD's own skills, in the two line colours and the spark of the CTD mark:
   [first colour, second colour, filled]. A skill the owner adds later gets the first letter of its name on a palm leaf. */
defineProps({ n: { type: String, required: true }, name: { type: String, default: "" } });
const ICONS = {
  answer: ["M19.2 9A8.5 8.5 0 1 1 15 4.800M12 12l8-8M20 7.500V4h-3.500", "M15.600 10.700A4 4 0 1 1 13.300 8.400", "M10.5 12a1.5 1.5 0 1 0 3.0 0a1.5 1.5 0 1 0 -3.0 0z"],
  simple: ["M4 12.500h7v7H4zM8.500 4h7v6h-7z", "M13.500 12.500h7v7h-7z", "M19.6 2.6000000000000005Q19.6 5.4 22.400000000000002 5.4Q19.6 5.4 19.6 8.2Q19.6 5.4 16.8 5.4Q19.6 5.4 19.6 2.6000000000000005z"],
  guide: ["M12 5v16M12 6h6l2.500 2.500L18 11h-6", "M12 13H6l-2.500 2.500L6 18h6", "M10.5 3.6a1.5 1.5 0 1 0 3.0 0a1.5 1.5 0 1 0 -3.0 0z"],
  quiz: ["M4 20V10a6 6 0 0 1 6-6h10v10a6 6 0 0 1-6 6z", "M9.600 9.700a2.500 2.500 0 1 1 3.500 2.300c-.8.4-1.100.8-1.100 1.700", "M10.8 16.7a1.2 1.2 0 1 0 2.4 0a1.2 1.2 0 1 0 -2.4 0z"],
  debug: ["M8 11a4 4 0 0 1 8 0v4a4 4 0 0 1-8 0zM12 11v8", "M8 13H4M16 13h4M8.300 9.700L5.200 7M15.700 9.700L18.800 7M8.400 16.700l-3.200 2.500M15.600 16.700l3.200 2.500", "M10.3 5a1.7 1.7 0 1 0 3.4 0a1.7 1.7 0 1 0 -3.4 0z"],
  exam: ["M6 3.500h8.500l4 4V20.500H6zM12.300 16.300l1.700 1.700 3-3.600", "M9 8.500h3.500M9 12h6", "M8.200000000000001 16.6a1.2 1.2 0 1 0 2.4 0a1.2 1.2 0 1 0 -2.4 0z"],
  notes: ["M7 3.500h12v17H7zM12 8h3.800M12 11.300h3.800", "M4.500 7h4.500M4.500 12H9M4.500 17H9", "M12.500 14.200h3v4.300l-1.500-1.200-1.500 1.200z"],
  plan: ["M4 6h16v14.500H4zM4 10.500h16", "M8 3.500v4M16 3.500v4M12 14h.01M16 14h.01M8 17.300h.01M12 17.300h.01", "M6.6 14a1.4 1.4 0 1 0 2.8 0a1.4 1.4 0 1 0 -2.8 0z"],
  review: ["M10 16.500a6.500 6.500 0 1 1 0-13 6.500 6.500 0 0 1 0 13zM8.700 8L6.700 10l2 2M11.300 8l2 2-2 2", "M15 15l5.500 5.500", "M19.2 2.4000000000000004Q19.2 5.2 22.0 5.2Q19.2 5.2 19.2 8.0Q19.2 5.2 16.4 5.2Q19.2 5.2 19.2 2.4000000000000004z"],
  interview: ["M3.500 4h11v8H8.700l-3 2.500V12H3.500z", "M17.500 9h3v7.500H19V19l-3-2.500h-5.500v-1.700", "M7.6 8a1.4 1.4 0 1 0 2.8 0a1.4 1.4 0 1 0 -2.8 0z"],
  writing: ["M3.500 19l5-14 5 14M5.400 14h6.200", "M14.800 20.500l.8-3 4.600-4.600 2.100 2.100-4.600 4.700z", "M18.6 3Q18.6 6 21.6 6Q18.6 6 18.6 9Q18.6 6 15.600000000000001 6Q18.6 6 18.6 3z"]
};
</script>
<template>
  <svg class="ic si" viewBox="0 0 24 24" aria-hidden="true">
    <template v-if="ICONS[n]"><path :d="ICONS[n][0]" /><path class="b" :d="ICONS[n][1]" /><path class="c" :d="ICONS[n][2]" /></template>
    <template v-else><path d="M4 20V10a6 6 0 0 1 6-6h10v10a6 6 0 0 1-6 6z" /><text x="12" y="16.200" text-anchor="middle">{{ [...name.trim()][0]?.toUpperCase() }}</text></template>
  </svg>
</template>
