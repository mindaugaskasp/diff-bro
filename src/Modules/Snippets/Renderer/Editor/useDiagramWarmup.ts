import { watch } from 'vue'
import type { SnippetStore } from '../Library/SnippetStore'

const IDLE_TIMEOUT_MS = 4000
const FALLBACK_DELAY_MS = 1500

function whenIdle(run: () => void): void {
  if (typeof window.requestIdleCallback === 'function') {
    window.requestIdleCallback(run, { timeout: IDLE_TIMEOUT_MS })
  } else setTimeout(run, FALLBACK_DELAY_MS)
}

// Watched, not checked once: a first run seeds the diagram example after mount.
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
