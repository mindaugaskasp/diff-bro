import { BrowserWindow, type BrowserWindowConstructorOptions, Menu } from 'electron'
import appIcon from '../../../../resources/icon.png?asset'
import { contextMenuRows } from './contextMenuRows'
import { denyNavigation } from '../Security/denyNavigation'
import { PASTE_GESTURES } from '../Comparison/pasteGestures'
import { bundleUrl } from './bundleUrl'
import { devUrl } from './devUrl'
import { hardenedPreferences } from '../Security/hardenedPreferences'
import { type SavedWindowState, savedWindowState } from './savedWindowState'
import { trackWindowState } from './trackWindowState'

// The toolbar sets the floor; tests/e2e/App/Toolbar/width.spec.ts reads it back.
const MIN_WIDTH = 1120
const MIN_HEIGHT = 640

// Zoom is the comparison's, never the frame's: scaling the chrome took the
// toolbar past the window's own minimum width.
function pinZoom(window: BrowserWindow): void {
  const contents = window.webContents
  // Electron 45 rejects this before the page has a frame.
  contents.on('dom-ready', () => {
    void contents.setVisualZoomLevelLimits(1, 1)
  })
  contents.setZoomFactor(1)
  contents.on('zoom-changed', () => {
    contents.setZoomFactor(1)
  })
}

function wirePage(window: BrowserWindow): void {
  const contents = window.webContents
  contents.on('context-menu', (...[, pointed]) => {
    const rows = contextMenuRows(pointed)
    if (rows.length > 0) Menu.buildFromTemplate(rows).popup({ window })
  })
  // Full screen has no signal a page can observe, so it is told.
  const tellFullScreen = (): void => {
    contents.send('window:fullscreen', window.isFullScreen())
  }
  window.on('enter-full-screen', tellFullScreen)
  window.on('leave-full-screen', tellFullScreen)
}

function optionsOf(saved: SavedWindowState, isShown: boolean): BrowserWindowConstructorOptions {
  const isMac = process.platform === 'darwin'
  return {
    show: isShown,
    width: saved.width ?? 1400,
    height: saved.height ?? 900,
    ...(saved.x === undefined ? {} : { x: saved.x }),
    ...(saved.y === undefined ? {} : { y: saved.y }),
    resizable: true,
    minWidth: MIN_WIDTH,
    minHeight: MIN_HEIGHT,
    backgroundColor: '#0d1117',
    ...(isMac ? {} : { icon: appIcon }),
    // Windows and Linux draw their own menu bar; macOS keeps the native one.
    autoHideMenuBar: !isMac,
    webPreferences: hardenedPreferences()
  }
}

function openPage(window: BrowserWindow): void {
  const served = devUrl()
  if (served) void window.loadURL(served)
  else void window.loadURL(bundleUrl('index.html'))
}

// The main window. Hidden for a launch at sign-in: built, so the shortcut and
// the terminal command have something to raise, but not thrown on screen.
export function createWindow({
  show: isShown = true
}: { readonly ['show']?: boolean } = {}): BrowserWindow {
  const saved = savedWindowState()
  const window = new BrowserWindow(optionsOf(saved, isShown))
  pinZoom(window)
  denyNavigation(window.webContents)
  PASTE_GESTURES.watch(window.webContents)
  wirePage(window)
  // Alt still reveals it; the menu stays installed so its accelerators work.
  if (process.platform !== 'darwin') window.setMenuBarVisibility(false)
  if (saved.isMaximized === true && isShown) window.maximize()
  trackWindowState(window)
  openPage(window)
  return window
}
