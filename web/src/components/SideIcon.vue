<script setup>
/* CTD's own icons, in the two line colours and the spark of the CTD mark:
   chat - the mark's chat bubble; project - a palm-leaf manuscript (olai chuvadi), many leaves tied into one bundle;
   memory - an oil lamp (agal vilakku) that is kept burning; skill - the pen that writes on palm leaf (ezhuthani);
   note - a page with leaf corners, lines of writing and the spark;
   planner - a wall calendar with leaf corners, a day marked by the spark;
   progress - three leaves, each taller than the one before, under the spark;
   extensions - two links of a chain in the two colours of the mark, joined at the spark;
   customize - three palm-leaf tiles, and the spark in the place of the fourth;
   hook - an arrow that turns from one leaf to the next;
   connect - a headset with palm-leaf ear cups, and the spark between them;
   space - two learners' leaves around one spark;
   account - a box of one's own things, with the spark coming out of it; safety - a palm leaf as a shield;
   activity - three moments on a line, the newest one the spark;
   history - a clock drawn in the two curves of the mark; settings - two sliders with palm-leaf knobs;
   kolam - the drawings on the page. */
defineProps({ n: { type: String, required: true } });
</script>
<template>
  <svg class="ic si" viewBox="0 0 24 24" aria-hidden="true">
    <template v-if="n === 'history'">
      <path d="M12.600 3.500A8.500 8.500 0 1 0 12.600 20.500" /><path class="b" d="M16.300 4.700A8.500 8.500 0 0 1 16.300 19.300" /><path d="M12 7.500V12l3.200 2.200" /><circle class="c" cx="12" cy="12" r="1.500" />
    </template>
    <template v-else-if="n === 'settings'">
      <path d="M3.500 7.500H11M17 7.500h3.500M11 10.300V8a3.200 3.200 0 0 1 3.200-3.200H17V7a3.200 3.200 0 0 1-3.200 3.300z" /><path class="b" d="M3.500 16.500H7M13 16.500h7.500M7 19.300V17a3.200 3.200 0 0 1 3.200-3.200H13V16a3.200 3.200 0 0 1-3.200 3.300z" /><circle class="c" cx="14" cy="7.500" r="1.200" />
    </template>
    <template v-else-if="n === 'chat'">
      <path d="M15.75 4.1A8.5 8.5 0 0 0 3.5 14.4" /><path class="b" d="M19.6 8.9A8.5 8.5 0 0 1 18.6 16.1L20.6 20.4L16 18.7A8.5 8.5 0 0 1 5.8 17.8" />
      <path class="c" d="M11.6 7c.5 3 1.5 4 4.5 4.5-3 .5-4 1.5-4.5 4.5-.5-3-1.5-4-4.5-4.5 3-.5 4-1.5 4.5-4.5z" />
    </template>
    <template v-else-if="n === 'project'">
      <path d="M4.8 15.5h14.4a1.8 1.8 0 0 1 1.8 1.8v1.4a1.8 1.8 0 0 1-1.8 1.8H4.8A1.8 1.8 0 0 1 3 18.7v-1.4a1.8 1.8 0 0 1 1.8-1.8z" /><path d="M4.9 15.3v-1.5A1.8 1.8 0 0 1 6.7 12h10.6a1.8 1.8 0 0 1 1.8 1.8v1.5" /><path d="M6.9 11.8v-1.4a1.8 1.8 0 0 1 1.8-1.8h2.5" />
      <path class="b" d="M8.5 12.2v8.2M15.5 12.2v8.2" />
      <path class="c" d="M17.2 1.8c.4 2.5 1.2 3.3 3.7 3.7-2.5.4-3.3 1.2-3.7 3.7-.4-2.5-1.2-3.3-3.7-3.7 2.5-.4 3.3-1.2 3.7-3.7z" />
    </template>
    <template v-else-if="n === 'note'">
      <path d="M11.500 3.500H8A4 4 0 0 0 4 7.500V19a1.500 1.500 0 0 0 1.500 1.500H15a4 4 0 0 0 4-4V12" /><path class="b" d="M8 11.500h5M8 15.500h7" />
      <path class="c" d="M17.500 1.800c.4 2.500 1.200 3.300 3.700 3.700-2.500.4-3.300 1.200-3.700 3.700-.4-2.500-1.200-3.300-3.700-3.700 2.500-.4 3.300-1.200 3.700-3.700z" />
    </template>
    <template v-else-if="n === 'planner'">
      <path d="M8 5h9.500A3.500 3.500 0 0 1 21 8.500V19a1.500 1.500 0 0 1-1.500 1.500H6.500A3.500 3.500 0 0 1 3 17V6.500A1.500 1.500 0 0 1 4.500 5z" /><path class="b" d="M3.200 9.800h17.600M8 2.800v4M16 2.800v4" />
      <path class="c" d="M12 11.300c.4 2.500 1.200 3.300 3.700 3.700-2.500.4-3.300 1.200-3.700 3.700-.4-2.500-1.200-3.300-3.700-3.700 2.500-.4 3.300-1.200 3.700-3.700z" />
    </template>
    <template v-else-if="n === 'progress'">
      <path d="M3.500 20.500v-3.500a3 3 0 0 1 3-3H8v3.500a3 3 0 0 1-3 3zM16 20.500v-10a4 4 0 0 1 4-4h.500v10a4 4 0 0 1-4 4z" /><path class="b" d="M9.800 20.500v-7a3.500 3.500 0 0 1 3.500-3.500h1v7a3.500 3.500 0 0 1-3.500 3.500z" />
      <path class="c" d="M7.500 2.500c.4 2.500 1.200 3.300 3.700 3.700-2.500.4-3.300 1.200-3.700 3.700-.4-2.500-1.200-3.300-3.700-3.700 2.500-.4 3.300-1.200 3.700-3.700z" />
    </template>
    <template v-else-if="n === 'extensions'">
      <path d="M10.200 7.200l1.600-1.600a4.500 4.500 0 0 1 6.400 6.400l-1.900 1.900" /><path class="b" d="M13.800 16.800l-1.600 1.600a4.500 4.500 0 0 1-6.400-6.400l1.900-1.900" />
      <path class="c" d="M12 8.300c.4 2.500 1.200 3.300 3.700 3.700-2.500.4-3.300 1.200-3.700 3.700-.4-2.500-1.200-3.300-3.700-3.700 2.500-.4 3.300-1.200 3.700-3.700z" />
    </template>
    <template v-else-if="n === 'customize'">
      <path d="M3.500 10.500V6.500a3 3 0 0 1 3-3h4v4a3 3 0 0 1-3 3zM3.500 20.500v-4a3 3 0 0 1 3-3h4v4a3 3 0 0 1-3 3z" /><path class="b" d="M13.500 20.500v-4a3 3 0 0 1 3-3h4v4a3 3 0 0 1-3 3z" />
      <path class="c" d="M17 2.300c.5 3.100 1.500 4.200 4.700 4.700-3.200.5-4.200 1.600-4.700 4.700-.5-3.100-1.500-4.200-4.700-4.700 3.200-.5 4.200-1.600 4.700-4.700z" />
    </template>
    <template v-else-if="n === 'hook'">
      <path d="M3.500 10.500V7a3.500 3.500 0 0 1 3.500-3.500h3.500V7A3.500 3.500 0 0 1 7 10.500zM13.500 20.500V17a3.500 3.500 0 0 1 3.500-3.500h3.500V17a3.500 3.500 0 0 1-3.500 3.500z" /><path class="b" d="M7 13.500V15a2.500 2.500 0 0 0 2.500 2.500h1.700M9.200 15l2.500 2.500L9.200 20" />
      <path class="c" d="M17.500 2.300c.4 2.500 1.200 3.300 3.700 3.700-2.500.4-3.300 1.200-3.700 3.700-.4-2.500-1.200-3.300-3.700-3.700 2.500-.4 3.300-1.200 3.700-3.700z" />
    </template>
    <template v-else-if="n === 'connect'">
      <path d="M4.500 13v-1.500a7.500 7.500 0 0 1 15 0V13M3.500 19v-3.500a3 3 0 0 1 3-3h1V16a3 3 0 0 1-3 3zM20.500 19v-3.500a3 3 0 0 0-3-3h-1V16a3 3 0 0 0 3 3z" /><path class="b" d="M19.500 19.200c-.6 1.500-2.300 2.300-5.500 2.300h-2" />
      <path class="c" d="M12 9.300c.4 2.500 1.200 3.300 3.700 3.700-2.500.4-3.300 1.200-3.700 3.700-.4-2.500-1.200-3.300-3.700-3.700 2.500-.4 3.300-1.200 3.700-3.700z" transform="translate(12 12.500) scale(.72) translate(-12 -13)" />
    </template>
    <template v-else-if="n === 'space'">
      <path d="M8 11.500a3.300 3.300 0 1 0 0-6.600 3.300 3.300 0 0 0 0 6.600zM2.500 20.500V18a4 4 0 0 1 4-4h3.500a4 4 0 0 1 4 4v2.500" /><path class="b" d="M16.500 13a2.700 2.700 0 1 0-.8-5.300M17.500 15.500a4 4 0 0 1 4 4v1" />
      <path class="c" d="M14.500 1.300c.35 2.100 1 2.800 3.100 3.100-2.100.35-2.800 1-3.100 3.100-.35-2.100-1-2.800-3.100-3.100 2.100-.35 2.800-1 3.100-3.100z" />
    </template>
    <template v-else-if="n === 'account'">
      <path d="M3.500 13.500h17v4a3 3 0 0 1-3 3h-11a3 3 0 0 1-3-3z" /><path class="b" d="M3.500 13.500l2.800-4h1.700M20.500 13.500l-2.800-4H16M9.500 16.800h5" />
      <path class="c" d="M12 2.300c.5 3.100 1.500 4.200 4.700 4.700-3.200.5-4.200 1.600-4.700 4.700-.5-3.100-1.500-4.200-4.700-4.700 3.200-.5 4.200-1.600 4.700-4.700z" />
    </template>
    <template v-else-if="n === 'safety'">
      <path d="M12 21C6.800 18.700 4 15.200 4 10.500V7.200C7.300 7 9.800 5.700 12 3" /><path class="b" d="M12 3c2.200 2.700 4.700 4 8 4.200v3.300c0 4.700-2.800 8.200-8 10.500" />
      <path class="c" d="M12 8c.4 2.900 1.300 3.800 4.200 4.200-2.900.4-3.800 1.300-4.200 4.200-.4-2.900-1.300-3.800-4.200-4.200 2.900-.4 3.800-1.300 4.200-4.200z" />
    </template>
    <template v-else-if="n === 'activity'">
      <path d="M6 10.500v2.500M6 17v4M12 6.500h5.500a3 3 0 0 0 3-3H15a3 3 0 0 0-3 3zM12 16.500h5.500a3 3 0 0 0 3-3H15a3 3 0 0 0-3 3z" /><path class="b" d="M12 20.500h6" /><circle cx="6" cy="15" r="2" />
      <path class="c" d="M6 1.800c.4 2.500 1.200 3.300 3.700 3.700-2.500.4-3.300 1.200-3.700 3.700-.4-2.500-1.200-3.300-3.700-3.700 2.500-.4 3.300-1.200 3.700-3.700z" />
    </template>
    <template v-else-if="n === 'memory'">
      <path d="M2.8 12.2h18.4c-.3 4.200-3.900 6.800-9.200 6.800s-8.900-2.600-9.200-6.800z" /><path class="b" d="M8.300 21.500h7.400M12 12v-1.600" />
      <path class="c" d="M12 1.500c2.300 2.500 3.200 4.100 3.200 5.500a3.200 3.200 0 0 1-6.400 0c0-1.400.9-3 3.200-5.500z" />
    </template>
    <template v-else-if="n === 'skill'">
      <path d="M4 20l1.300-4.300L15.800 5.200l3 3L8.300 18.700z" /><path class="b" d="M13.200 7.800l3 3M12.500 20.500H20" />
      <path class="c" d="M6.500 1.800c.4 2.500 1.200 3.300 3.700 3.700-2.500.4-3.300 1.200-3.700 3.700-.4-2.500-1.200-3.300-3.700-3.700 2.500-.4 3.300-1.200 3.700-3.700z" />
    </template>
    <template v-else>
      <path d="M12 12C8.8 8.6 9.4 3.2 12 3.2S15.2 8.6 12 12C8.6 15.2 3.2 14.6 3.2 12" /><path d="M12 12C15.2 15.4 14.6 20.8 12 20.8S8.8 15.4 12 12C15.4 8.8 20.8 9.4 20.8 12S15.4 15.2 12 12C8.6 8.8 3.2 9.4 3.2 12" />
    </template>
  </svg>
</template>
