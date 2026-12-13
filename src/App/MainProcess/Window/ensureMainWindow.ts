import { BrowserWindow, app } from 'electron'
import type { AppWindow } from './AppWindow'
import { isMainWindowMissing, launcherFocus } from '../../../Modules/QuickLook/index'
import { LAUNCHER } from '../QuickLook/launcher'

// The main window, opened where there is none, restored, shown and focused.
// The focus the launcher's hiding parked is let go first, or focusing would
// silently do nothing.
export function ensureMainWindow(): AppWindow | null {
  launcherFocus.allowMainFocus(LAUNCHER.mainWindow())
  const isMissing = isMainWindowMissing(BrowserWindow.getAllWindows(), LAUNCHER.current())
  const main = isMissing ? LAUNCHER.openMain() : LAUNCHER.mainWindow()
  if (main === null) return null
  if (main.isMinimized()) main.restore()
  main.show()
  // macOS raises the window inside the app but not the app, nor its Space.
  if (process.platform === 'darwin') app.focus({ steal: true })
  main.focus()
  return main
}
