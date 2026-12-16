import { BrowserWindow } from 'electron'
import { join } from 'node:path'
import {
  launcherGutter,
  launcherSize,
  launcherSpaceBehavior
} from '../../../Modules/QuickLook/index'
import { denyNavigation } from '../Security/denyNavigation'
import { devUrl } from '../Window/devUrl'
import { hardenedPreferences } from '../Security/hardenedPreferences'
import { LAUNCHER_ROUTE } from './launcherRoute'

function newLauncher(space: ReturnType<typeof launcherSpaceBehavior>): BrowserWindow {
  const card = launcherSize()
  const gutter = launcherGutter(LAUNCHER_ROUTE) * 2
  return new BrowserWindow({
    width: card.width + gutter,
    height: card.height + gutter,
    show: false,
    frame: false,
    // Summoned over another app: without this macOS spends the first click on
    // activating the window, and every row ignored the first press.
    acceptFirstMouse: true,
    transparent: true,
    backgroundColor: '#00000000',
    resizable: false,
    // Frameless: the drag bands are its only handle.
    movable: true,
    minimizable: false,
    maximizable: false,
    fullscreenable: false,
    skipTaskbar: true,
    alwaysOnTop: true,
    ...(space ? { type: space.windowType } : {}),
    webPreferences: hardenedPreferences()
  })
}

// The quick look window, with the same fences as the main window: the
// session's kill switch covers it, and its own are declared here, never
// left to a default.
export function buildLauncher(onBlur: (launcher: BrowserWindow) => void): BrowserWindow {
  const space = launcherSpaceBehavior(process.platform)
  const launcher = newLauncher(space)
  if (space) {
    launcher.setAlwaysOnTop(true, space.level)
    launcher.setVisibleOnAllWorkspaces(space.visibleOnAllWorkspaces, {
      visibleOnFullScreen: space.visibleOnFullScreen,
      skipTransformProcessType: space.skipTransformProcessType
    })
  }
  denyNavigation(launcher.webContents)
  // Spotlight-like: put away on click-away, kept warm rather than destroyed.
  launcher.on('blur', () => {
    onBlur(launcher)
  })
  const served = devUrl()
  if (served) void launcher.loadURL(`${served}/quicklook.html#${LAUNCHER_ROUTE}`)
  else
    void launcher.loadFile(join(__dirname, '../renderer/quicklook.html'), { hash: LAUNCHER_ROUTE })
  return launcher
}
