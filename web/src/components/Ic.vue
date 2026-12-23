<script setup>
/* Line icons, drawn on a 24 by 24 grid. */
defineProps({ n: { type: String, required: true } });
const PATHS = {
  menu: "M4 7h16M4 12h16M4 17h10", plus: "M12 5v14M5 12h14", send: "M12 19V5M6 11l6-6 6 6", stop: "M8 8h8v8H8z", close: "M6 6l12 12M18 6L6 18", more: "M6 12h.01M12 12h.01M18 12h.01",
  move: "M4 7V5h6l2 2.5h8V19H4v-5M3 10.5h9M9.5 8l2.5 2.5L9.5 13",
  flag: "M6 21V4M6 5h11l-2 4 2 4H6",
  search: "M11 18a7 7 0 1 1 0-14 7 7 0 0 1 0 14zM16 16l4 4", copy: "M9 9h10v11H9zM5 15V4h10", check: "M5 12.5l4.5 4.5L19 7.5", retry: "M19 12a7 7 0 1 1-2.2-5.1M19 4v4h-4", edit: "M5 19l1-4L16.5 4.5l3 3L9 18z",
  sun: "M12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6L7 7M17 17l1.4 1.4M5.6 18.4L7 17M17 7l1.4-1.4", moon: "M19 14.5A7.5 7.5 0 0 1 9.5 5a7.5 7.5 0 1 0 9.5 9.5z",
  user: "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM5 20c.6-3.6 3.4-5.5 7-5.5s6.400 1.900 7 5.500", info: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 11v5M12 8h.01", book: "M5 5.500C7.500 4.300 10 4.300 12 6c2-1.700 4.500-1.700 7-.500V18c-2.500-1.200-5-1.200-7 .500-2-1.700-4.500-1.700-7-.500zM12 6v12.500",
  down: "M12 5v14M6 13l6 6 6-6", chevron: "M7 10l5 5 5-5", save: "M12 4v11M7 11l5 5 5-5M5 20h14", play: "M8 5.500v13l10-6.500z", trash: "M5 7h14M10 7V4.500h4V7M7 7l1 13h8l1-13", out: "M14 5h5v14h-5M4 12h11M11 8l4 4-4 4", globe: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18"
};
</script>
<template><svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path :d="PATHS[n]" /></svg></template>
