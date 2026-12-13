import { APP_TRAY } from './appTray'
import { ensureMainWindow } from './ensureMainWindow'
import { MAIN_MODULES } from './mainModules'
import { openMainWindow } from './openMainWindow'
import { shouldStartHidden } from './shouldStartHidden'
import { startQuickLook } from './startQuickLook'
import type { StartupStep } from './StartupStep'
import { toggleQuickLook } from './toggleQuickLook'
import { VAULT } from './vault'

const openFirstWindow = (): unknown => openMainWindow({ show: !shouldStartHidden(process.argv) })

// Before the tray: it is what hands ensureMainWindow the way to build one.
const startLauncher = (): void => {
  startQuickLook(openMainWindow, VAULT.settings()['quickLookShortcut'])
}

const installTray = (): unknown =>
  APP_TRAY.install({ openMainWindow: () => ensureMainWindow(), toggleQuickLook })

// The windows, then what needs one to raise. A login-item launch comes up in
// the tray, its window built but not shown.
export function windowSteps(): StartupStep[] {
  return [
    ['window', openFirstWindow],
    ['quickLook', startLauncher],
    ['tray', installTray],
    ['lan', MAIN_MODULES.startLan]
  ]
}
