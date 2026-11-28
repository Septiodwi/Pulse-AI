<script setup lang="ts">
const paths = {
  activity: 'M5 19V12h3v7zm6 0V8h3v11zm6 0V4h3v15z',
  dashboard: 'M4 8V5h16v14H4V8m2 8 4-5 4 2 3-5m-3 0h3v3',
  people: 'M15 20H3v-2a4 4 0 0 1 4-4h4a4 4 0 0 1 4 4zm6 0h-3m-3-6h2a4 4 0 0 1 4 4M12 8a3 3 0 1 1-6 0 3 3 0 0 1 6 0zm4-3a3 3 0 1 1 0 6',
  accounts: 'M3 5h18v14H3zm0 5h18M3 14h18M9 10v9',
  profile: 'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20zm3-12a3 3 0 1 1-6 0 3 3 0 0 1 6 0zm-9 9c0-5 12-5 12 0',
  person: 'M16 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0ZM4 21v-2a8 8 0 0 1 16 0v2Z',
  shield: 'M12 2 3 6v4c0 6 4 10 9 12 5-2 9-6 9-12V6Zm-4 10 3 3 5-6',
  badge: 'M3 5h18v14H3zM8 10h.01M5 16c0-4 6-4 6 0m3-6h4m-4 4h4',
  key: 'M14 14a6 6 0 1 0-4-4l-8 8v4h4v-3h3v-3zm3-7h.01',
  eye: 'M2 12s4-7 10-7 10 7 10 7-4 7-10 7-10-7-10-7zm13 0a3 3 0 1 1-6 0 3 3 0 0 1 6 0z',
  screen: 'M3 4h18v13H3zm9 13v4m-5 0h10',
  box: 'm12 2 8 5v10l-8 5-8-5V7zm0 20V12m-8-5 8 5 8-5',
  idea: 'M9 18v-2c0-2-4-3-4-7a7 7 0 1 1 14 0c0 4-4 5-4 7v2zm1 3h4',
  calendar: 'M4 5h16v16H4zm0 5h16M8 3v4m8-4v4m-8 7h3m-3 3h6',
  sparkles: 'M10 4l2 5 5 2-5 2-2 5-2-5-5-2 5-2zm9-1v4m-2-2h4m-2 11v4m-2-2h4',
  settings: 'm9 4 1-2h4l1 2 2 1 2-1 2 4-2 2v4l2 2-2 4-2-1-2 1-1 2h-4l-1-2-2-1-2 1-2-4 2-2v-4L3 8l2-4 2 1zm6 8a3 3 0 1 1-6 0 3 3 0 0 1 6 0',
  network: 'M12 7v4m0 0-6 4m6-4 6 4M14 5a2 2 0 1 1-4 0 2 2 0 0 1 4 0zm-7 13a2 2 0 1 1-4 0 2 2 0 0 1 4 0zm14 0a2 2 0 1 1-4 0 2 2 0 0 1 4 0z',
  target: 'M12 12l8-8m0 0v4m0-4h-4m-2 5a4 4 0 1 0 2 3m-2-8a8 8 0 1 0 6 8',
  external: 'M14 4h6v6m0-6-9 9m7 0v6H5V6h6',
  connection: 'm9 15 6-6m-4-2 3-3a4 4 0 0 1 6 6l-3 3m-4 4-3 3a4 4 0 0 1-6-6l3-3',
  channels: 'M11 3v10h10A10 10 0 1 1 11 3zm3-1v8h8a8 8 0 0 0-8-8z',
  agent: 'M5 8h14v12H5zm-3 4v4m20-4v4M12 4v4m-1-4h2m-4 9h.01m6 0h.01m-6 4h6',
  bolt: 'm13 2-9 12h7l-1 8 10-12h-7z',
  latest: 'M5 9h14v12H5zM4 4h16v5H4zm5 9h6',
  ranking: 'M4 4h16v13H4zm3 10 3-4 4 2 3-5m-9 14 4-4 4 4',
  refresh: 'M20 7v5h-5M4 17v-5h5m10-2A7 7 0 0 0 7 6L4 9m16 6-3 3a7 7 0 0 1-12-4',
  add: 'M12 5v14M5 12h14',
}
defineProps<{ name: keyof typeof paths }>()
</script>

<template>
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    <path :d="paths[name]" />
  </svg>
</template>
