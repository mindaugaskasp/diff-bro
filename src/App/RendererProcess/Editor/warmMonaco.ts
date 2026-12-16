import { monacoReady } from './monacoReady'

const IDLE_TIMEOUT_MS = 4000
const FALLBACK_DELAY_MS = 1500

const warm = (): void => void monacoReady()

// Loads Monaco ahead of the first editor, in the first idle moment after the
// window paints, so opening a snippet does not wait on it.
export function warmMonaco(): void {
  if (typeof window.requestIdleCallback === 'function')
    window.requestIdleCallback(warm, { timeout: IDLE_TIMEOUT_MS })
  else setTimeout(warm, FALLBACK_DELAY_MS)
}
