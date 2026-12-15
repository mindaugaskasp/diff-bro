import type { BrowserWindow } from 'electron'
import { writeFile } from 'node:fs/promises'
import { createStateSaver } from './createStateSaver'
import { windowStatePath } from './windowStatePath'

async function writeState(state: unknown): Promise<void> {
  try {
    await writeFile(windowStatePath(), JSON.stringify(state))
  } catch {
    // An unwritable profile only costs the next launch its place.
  }
}

// The size and place, kept across launches.
export function trackWindowState(window: BrowserWindow): void {
  const saver = createStateSaver({
    snapshot: () => ({ ...window.getNormalBounds(), maximized: window.isMaximized() }),
    ['write']: (state): void => {
      void writeState(state)
    },
    isGone: () => window.isDestroyed()
  })
  window.on('resize', saver.soon)
  window.on('move', saver.soon)
  window.on('close', saver.now)
}
