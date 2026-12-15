import { app, globalShortcut } from 'electron'
import type { AppWindow } from '../Window/AppWindow'
import { LAUNCHER } from './launcher'
import { QUICK_LOOK_SHORTCUT } from './quickLookShortcut'

// Binds the shortcut chosen in Settings and lends the launcher the way to
// open a main window. The OS holds the binding for the process, so it is
// released on quit.
export function startQuickLook(
  openMainWindow: () => AppWindow | null | undefined,
  storedShortcut: unknown
): void {
  LAUNCHER.lendMainOpener(openMainWindow)
  QUICK_LOOK_SHORTCUT.start(storedShortcut)
  app.on('will-quit', () => {
    globalShortcut.unregisterAll()
  })
}
