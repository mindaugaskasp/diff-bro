import { type BrowserWindow, type Rectangle, screen } from 'electron'
import { displayForPoint, launcherSize, placeWindow } from '../../../Modules/QuickLook/index'
import { ensureLauncher } from './ensureLauncher'
import { fadeOutQuickLook } from './fadeOutQuickLook'
import { LAUNCHER } from './launcher'
import { noteLauncher } from './noteLauncher'

// A window made unresizable keeps its size on Windows, so it is let go for the write.
function moveTo(launcher: BrowserWindow, bounds: Rectangle): void {
  launcher.setResizable(true)
  launcher.setBounds(bounds)
  launcher.setResizable(false)
}

// Onto the display under the pointer, every summons.
function reveal(launcher: BrowserWindow): void {
  LAUNCHER.setFading(false)
  const cursor = screen.getCursorScreenPoint()
  const display = displayForPoint(screen.getAllDisplays(), cursor) ?? screen.getPrimaryDisplay()
  const size = launcherSize(display.workArea)
  const bounds = { ...placeWindow(display.workArea, size), ...size }
  noteLauncher({ event: 'reveal', cursor, launcher: bounds })
  moveTo(launcher, bounds)
  // Its page keeps its own store: it reads the library again and refocuses.
  launcher.webContents.send('quicklook:show')
  launcher.show()
  launcher.focus()
}

// A press mid-fade brings the card back.
export function toggleQuickLook(): void {
  const launcher = ensureLauncher()
  if (launcher.isVisible() && !LAUNCHER.isFading()) fadeOutQuickLook(launcher)
  else reveal(launcher)
}
