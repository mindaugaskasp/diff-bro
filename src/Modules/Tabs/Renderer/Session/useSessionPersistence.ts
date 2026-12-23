import { watch } from 'vue'
import { sessionWriter } from './sessionWriter'
import type { SessionSource } from './SessionSource'

// Long enough that typing in the paste panes does not seal a session at
// each key, short enough that quitting straight after an edit keeps it.
const SAVE_DELAY = 500

type Writer = ReturnType<typeof sessionWriter>

// As well as can be done on the way out: a write begun here mostly lands
// before the process goes. A hidden window may be the last that is seen of
// it: closing to the tray hides, and a large session waits seconds to be written.
function flushOnTheWayOut(writer: Writer): () => void {
  const onUnload = (): void => {
    if (writer.hasWaiting()) void writer.flush()
  }
  const onHidden = (): void => {
    if (document.visibilityState === 'hidden') onUnload()
  }
  window.addEventListener('beforeunload', onUnload)
  document.addEventListener('visibilitychange', onHidden)
  return (): void => {
    window.removeEventListener('beforeunload', onUnload)
    document.removeEventListener('visibilitychange', onHidden)
  }
}

// Keeps the stored session in step with what is open. What is watched is
// what a stored session holds and no more: a watcher of everything would
// walk a whole grid each time a notice showed.
export function useSessionPersistence(
  store: SessionSource,
  { delay = SAVE_DELAY }: { readonly delay?: number } = {}
): { flush: () => Promise<void>; stop: () => void } {
  const writer = sessionWriter(store, delay)
  // A tab's own copy is not watched: it changes only as tabs switch, and
  // the tab in front changes with it.
  const stopWatch = watch(
    () => [store.activeId, store.tabs.map((tab) => [tab.id, tab.customTitle]), store.liveDocument],
    writer.schedule
  )
  const stopFlushing = flushOnTheWayOut(writer)
  return {
    flush: writer.flush,
    stop: (): void => {
      writer.cancel()
      stopWatch()
      stopFlushing()
    }
  }
}
