import { app } from 'electron'
import { VAULT } from './vault'

// A disk that never answers must not keep the app from quitting.
const LONGEST_HOLD_MS = 5000

const held = { isOver: false }

async function delayOf(wait: number): Promise<void> {
  await new Promise((resolve) => {
    setTimeout(resolve, wait)
  })
}

// will-quit's listener: a store's write leaves main's thread, so one asked for
// a moment before the quit may not have landed. The quit is held for it once,
// then asked for again.
export function holdQuitForStores(event: { preventDefault: () => void }): void {
  if (held.isOver || !VAULT.hasUnwrittenStores()) return
  event.preventDefault()
  held.isOver = true
  void Promise.race([VAULT.settleStores(), delayOf(LONGEST_HOLD_MS)]).then(() => {
    app.quit()
  })
}
