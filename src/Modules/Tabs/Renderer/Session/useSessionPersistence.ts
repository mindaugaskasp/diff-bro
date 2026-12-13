import { watch } from 'vue'
import { sessionWriter } from './sessionWriter'
import type { TabsStore } from '../Store/TabsStore'

// Long enough that typing in the paste panes does not seal a session at
// each key, short enough that quitting straight after an edit keeps it.
const SAVE_DELAY = 500

// Keeps the stored session in step with what is open. What is watched is
// what a stored session holds and no more: a watcher of everything would
// walk a whole grid each time a notice showed.
export function useSessionPersistence(
  store: TabsStore,
  { delay = SAVE_DELAY }: { readonly delay?: number } = {}
): { flush: () => Promise<void>; stop: () => void } {
  const writer = sessionWriter(store, delay)
  // A tab's own copy is not watched: it changes only as tabs switch, and
  // the tab in front changes with it.
  const stopWatch = watch(
    () => [store.activeId, store.tabs.map((tab) => [tab.id, tab.customTitle]), store.liveDocument],
    writer.schedule
  )
  // As well as can be done on the way out: a write begun here mostly
  // lands before the process goes.
  const onUnload = (): void => {
    if (writer.hasWaiting()) void writer.flush()
  }
  window.addEventListener('beforeunload', onUnload)
  return {
    flush: writer.flush,
    stop: (): void => {
      writer.cancel()
      stopWatch()
      window.removeEventListener('beforeunload', onUnload)
    }
  }
}
