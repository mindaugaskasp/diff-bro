import { BrowserWindow } from 'electron'
import type { AppWindow } from '../Window/AppWindow'
import { LAUNCHER } from '../QuickLook/launcher'

// Bare Xvfb reports no keyboard focus, so the first window stands in.
const focusedWindow = (): AppWindow | null =>
  BrowserWindow.getFocusedWindow() ?? BrowserWindow.getAllWindows()[0] ?? null

// Only the main window holds a document. With the launcher up it has the
// focus, and an action sent there did nothing.
function documentWindow(): AppWindow | null {
  const focused = focusedWindow()
  if (!LAUNCHER.isLauncher(focused)) return focused
  return BrowserWindow.getAllWindows().find((open) => !LAUNCHER.isLauncher(open)) ?? null
}

export function sendMenuAction(action: string): void {
  documentWindow()?.webContents.send('menu:action', action)
}
