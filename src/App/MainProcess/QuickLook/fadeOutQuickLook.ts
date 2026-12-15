import type { BrowserWindow } from 'electron'
import { dismissQuickLook } from './dismissQuickLook'
import { LAUNCHER } from './launcher'

// Windows shows a hidden window's last frame again on its next show, so the
// page fades the card out and then asks for the hide itself.
export function fadeOutQuickLook(launcher: BrowserWindow): void {
  if (!launcher.isVisible() || LAUNCHER.isFading()) return
  if (launcher.webContents.isLoading()) {
    dismissQuickLook()
    return
  }
  LAUNCHER.setFading(true)
  launcher.webContents.send('quicklook:dismiss')
}
