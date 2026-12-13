// An in-place upgrade swaps the bundle under a running window, so the next
// lazily loaded chunk no longer matches the disk. Relaunch once to pick up the
// new build; the guard lets a genuinely broken chunk show its error next boot.
const RELAUNCH_GUARD = 'diffbro.staleChunkRelaunch'
const CLEAR_AFTER_MS = 15_000

export function installUpdateRecovery(): void {
  if (!import.meta.env.PROD) return
  window.addEventListener('vite:preloadError', (event) => {
    event.preventDefault()
    if (localStorage.getItem(RELAUNCH_GUARD)) return
    localStorage.setItem(RELAUNCH_GUARD, '1')
    void window.api.relaunch()
  })
  setTimeout(() => {
    localStorage.removeItem(RELAUNCH_GUARD)
  }, CLEAR_AFTER_MS)
}
