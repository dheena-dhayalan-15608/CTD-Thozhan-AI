<script setup>
/* CTD's own icons, in the two line colours and the spark of the CTD mark:
   chat - the mark's chat bubble; project - a palm-leaf manuscript (olai chuvadi), many leaves tied into one bundle;
   kolam - the drawings on the page. */
defineProps({ n: { type: String, required: true } });
</script>
<template>
  <svg class="ic si" viewBox="0 0 24 24" aria-hidden="true">
    <template v-if="n === 'chat'">
      <path d="M15.75 4.1A8.5 8.5 0 0 0 3.5 14.4" /><path class="b" d="M19.6 8.9A8.5 8.5 0 0 1 18.6 16.1L20.6 20.4L16 18.7A8.5 8.5 0 0 1 5.8 17.8" />
      <path class="c" d="M11.6 7c.5 3 1.5 4 4.5 4.5-3 .5-4 1.5-4.5 4.5-.5-3-1.5-4-4.5-4.5 3-.5 4-1.5 4.5-4.5z" />
    </template>
    <template v-else-if="n === 'project'">
      <path d="M4.8 15.5h14.4a1.8 1.8 0 0 1 1.8 1.8v1.4a1.8 1.8 0 0 1-1.8 1.8H4.8A1.8 1.8 0 0 1 3 18.7v-1.4a1.8 1.8 0 0 1 1.8-1.8z" /><path d="M4.9 15.3v-1.5A1.8 1.8 0 0 1 6.7 12h10.6a1.8 1.8 0 0 1 1.8 1.8v1.5" /><path d="M6.9 11.8v-1.4a1.8 1.8 0 0 1 1.8-1.8h2.5" />
      <path class="b" d="M8.5 12.2v8.2M15.5 12.2v8.2" />
      <path class="c" d="M17.2 1.8c.4 2.5 1.2 3.3 3.7 3.7-2.5.4-3.3 1.2-3.7 3.7-.4-2.5-1.2-3.3-3.7-3.7 2.5-.4 3.3-1.2 3.7-3.7z" />
    </template>
    <template v-else>
      <path d="M12 12C8.8 8.6 9.4 3.2 12 3.2S15.2 8.6 12 12C8.6 15.2 3.2 14.6 3.2 12" /><path d="M12 12C15.2 15.4 14.6 20.8 12 20.8S8.8 15.4 12 12C15.4 8.8 20.8 9.4 20.8 12S15.4 15.2 12 12C8.6 8.8 3.2 9.4 3.2 12" />
    </template>
  </svg>
</template>
