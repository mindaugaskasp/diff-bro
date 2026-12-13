import type { TabsStore } from '../Store/TabsStore'

interface SessionWriter {
  // Writes once nothing more has been asked for the length of the delay.
  schedule: () => void
  flush: () => Promise<void>
  cancel: () => void
  hasWaiting: () => boolean
}

// Writes of the session, held back so that a burst of edits is one.
export function sessionWriter(store: TabsStore, delay: number): SessionWriter {
  const waiting: { timer: ReturnType<typeof setTimeout> | null } = { timer: null }
  const cancel = (): void => {
    if (waiting.timer !== null) clearTimeout(waiting.timer)
    waiting.timer = null
  }
  const flush = async (): Promise<void> => {
    cancel()
    await store.saveSession()
  }
  return {
    cancel,
    flush,
    hasWaiting: () => waiting.timer !== null,
    schedule: (): void => {
      cancel()
      waiting.timer = setTimeout(() => void flush(), delay)
    }
  }
}
