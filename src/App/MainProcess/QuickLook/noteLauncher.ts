import { type Point, type Rectangle, screen } from 'electron'
import { launcherDiagnostics } from '../../../Modules/QuickLook/index'
import { appendLog } from '../ErrorLog/appendLog'
import { LAUNCHER } from './launcher'

interface Noted {
  readonly event: 'reveal' | 'hide'
  readonly cursor: Point
  readonly launcher?: Rectangle | undefined
}

const mainSeen = (): Parameters<typeof launcherDiagnostics>[0]['main'] => {
  const main = LAUNCHER.mainWindow()
  return (
    main && {
      visible: main.isVisible(),
      minimized: main.isMinimized(),
      focused: main.isFocused(),
      bounds: main.getBounds()
    }
  )
}

// Not an error: where the displays and windows are at each summons and
// dismissal, so a report of the main window rising with it can be read
// against a real layout.
export function noteLauncher({ event, cursor, launcher }: Noted): void {
  const context = launcherDiagnostics({
    event,
    displays: screen.getAllDisplays(),
    cursor,
    main: mainSeen(),
    launcher
  })
  appendLog({ source: 'quicklook', level: 'info', message: `launcher ${event}`, context })
}
