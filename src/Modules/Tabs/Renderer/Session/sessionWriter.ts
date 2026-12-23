import { sessionPause } from '../../Domain/Session/sessionPause'
import { sessionWeight } from '../../Domain/Session/sessionWeight'
import type { SessionSource } from './SessionSource'

interface SessionWriter {
  // Writes once nothing more has been asked for the length of the delay.
  schedule: () => void
  flush: () => Promise<void>
  cancel: () => void
  hasWaiting: () => boolean
}

// Writes of the session, held back so that a burst of edits is one, and held
// back longer the more there is to write.
export function sessionWriter(store: SessionSource, delay: number): SessionWriter {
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
      const wait = sessionPause(sessionWeight(store.tabs, store.liveDocument), delay)
      waiting.timer = setTimeout(() => void flush(), wait)
    }
  }
}
