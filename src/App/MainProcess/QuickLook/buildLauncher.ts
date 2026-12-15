import { BrowserWindow } from 'electron'
import { join } from 'node:path'
import { launcherSize, launcherSpaceBehavior } from '../../../Modules/QuickLook/index'
import { denyNavigation } from '../Security/denyNavigation'
import { DEV_URL } from '../Window/devUrl'
import { hardenedPreferences } from '../Security/hardenedPreferences'

function newLauncher(): BrowserWindow {
  return new BrowserWindow({
    // The card is flat and fills the window, so these are its exact dimensions.
    ...launcherSize(),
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
    webPreferences: hardenedPreferences()
  })
}

// The quick look window, with the same fences as the main window: the
// session's kill switch covers it, and its own are declared here, never
// left to a default.
export function buildLauncher(onBlur: (launcher: BrowserWindow) => void): BrowserWindow {
  const launcher = newLauncher()
  const space = launcherSpaceBehavior(process.platform)
  if (space) {
    launcher.setAlwaysOnTop(true, space.level)
    launcher.setVisibleOnAllWorkspaces(space.visibleOnAllWorkspaces, {
      visibleOnFullScreen: space.visibleOnFullScreen
    })
  }
  denyNavigation(launcher.webContents)
  // Spotlight-like: put away on click-away, kept warm rather than destroyed.
  launcher.on('blur', () => {
    onBlur(launcher)
  })
  if (DEV_URL) void launcher.loadURL(`${DEV_URL}/quicklook.html`)
  else void launcher.loadFile(join(__dirname, '../renderer/quicklook.html'))
  return launcher
}
