import { watch } from 'vue'
import type { SnippetStore } from '../Library/SnippetStore'

const IDLE_TIMEOUT_MS = 4000
const FALLBACK_DELAY_MS = 1500

function whenIdle(run: () => void): void {
  if (typeof window.requestIdleCallback === 'function') {
    window.requestIdleCallback(run, { timeout: IDLE_TIMEOUT_MS })
  } else setTimeout(run, FALLBACK_DELAY_MS)
}

// Pulls the diagram renderer in while the app is idle: it is a large chunk
// kept out of the main bundle, and the first diagram of a session paid for
// it. Watched and not checked once: on a first run the example is seeded
// after mount, so a library that will hold a diagram does not look like one
// yet.
export function useDiagramWarmup(store: SnippetStore, warm: () => void): void {
  let isWarmed = false
  watch(
    () => store.hasDiagrams(),
    (hasDiagrams) => {
      if (!hasDiagrams || isWarmed) return
      isWarmed = true
      whenIdle(warm)
    },
    { immediate: true }
  )
}
