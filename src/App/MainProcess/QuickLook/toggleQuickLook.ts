import { type BrowserWindow, screen } from 'electron'
import { displayForPoint, launcherBounds } from '../../../Modules/QuickLook/index'
import { ensureLauncher } from './ensureLauncher'
import { fadeOutQuickLook } from './fadeOutQuickLook'
import { LAUNCHER } from './launcher'
import { LAUNCHER_ROUTE } from './launcherRoute'
import { moveLauncher } from './moveLauncher'
import { noteLauncher } from './noteLauncher'

// The card takes the pointer until the page says it has left it.
function reveal(launcher: BrowserWindow): void {
  LAUNCHER.setFading(false)
  const cursor = screen.getCursorScreenPoint()
  const display = displayForPoint(screen.getAllDisplays(), cursor) ?? screen.getPrimaryDisplay()
  const bounds = launcherBounds(display.workArea, {
    route: LAUNCHER_ROUTE,
    current: launcher.getBounds()
  })
  noteLauncher({ event: 'reveal', cursor, launcher: bounds })
  moveLauncher(launcher, bounds)
  if (LAUNCHER_ROUTE === 'overlay') launcher.setIgnoreMouseEvents(false)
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
