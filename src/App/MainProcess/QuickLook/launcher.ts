import { BrowserWindow } from 'electron'
import type { AppWindow } from '../Window/AppWindow'
import { buildLauncher } from './buildLauncher'

type MainOpener = () => AppWindow | null | undefined

const held: { window: BrowserWindow | null; openMain: MainOpener | null } = {
  window: null,
  openMain: null
}

// The launcher's one window, made on first summons and kept warm. It never
// owns the main window: the way to open one is lent to it.
export const LAUNCHER = {
  // It holds no document and never wires menu actions, so one routed to it is dropped.
  isLauncher: (candidate: unknown): boolean => candidate !== null && candidate === held.window,
  current: (): BrowserWindow | null => held.window,
  ensure: (): BrowserWindow => {
    if (held.window === null || held.window.isDestroyed()) held.window = buildLauncher()
    return held.window
  },
  mainWindow: (): AppWindow | null =>
    BrowserWindow.getAllWindows().find((open) => open !== held.window) ?? null,
  lendMainOpener: (openMain: MainOpener): void => {
    held.openMain = openMain
  },
  openMain: (): AppWindow | null => held.openMain?.() ?? null,
  // A hidden launcher left alive would keep the app from quitting off macOS.
  destroy: (): void => {
    if (held.window !== null && !held.window.isDestroyed()) held.window.destroy()
    held.window = null
  }
}
