// Import cycles that predate the guard, one key per cycle. A new cycle fails,
// and so does a listed one that is gone: delete its key, never add one.
export const KNOWN_CYCLES = [
  'src/renderer/src/stores/diffStore.js | src/renderer/src/stores/snippetStore.js | src/renderer/src/stores/tabsStore.js | src/renderer/src/stores/vaultStore.js',
  'src/renderer/src/stores/diffStore.js | src/renderer/src/stores/tabsStore.js | src/renderer/src/stores/vaultStore.js',
  'src/renderer/src/stores/snippetStore.js | src/renderer/src/stores/vaultStore.js',
  'src/renderer/src/stores/tabsStore.js | src/renderer/src/stores/vaultStore.js'
]
