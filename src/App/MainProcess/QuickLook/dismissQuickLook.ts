import { screen } from 'electron'
import { launcherFocus } from '../../../Modules/QuickLook/index'
import { LAUNCHER } from './launcher'
import { noteLauncher } from './noteLauncher'

export function dismissQuickLook(): void {
  LAUNCHER.setFading(false)
  const launcher = LAUNCHER.current()
  noteLauncher({
    event: 'hide',
    cursor: screen.getCursorScreenPoint(),
    launcher: launcher?.getBounds()
  })
  launcherFocus.hide({ launcher, main: LAUNCHER.mainWindow(), platform: process.platform })
}
