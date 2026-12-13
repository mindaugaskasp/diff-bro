// The floating quick look-up window: the Electron glue (window, shortcut, IPC)
// over the QuickLook module's cores.
//
// SECURITY: the offline guarantee holds for EVERY window. The network kill
// switch and the deny-all permission handler are session-level (security.js) and
// already cover this window; the per-window guards below (hardened
// webPreferences, window-open deny, will-navigate block) are re-declared here
// exactly as window.js does — never trust a default to carry them.
import { BrowserWindow, app, globalShortcut, ipcMain, screen } from 'electron'
import { join } from 'path'
import { DEV_URL } from '../App/Main/devUrl'
import { readSettings } from './appData'
import { appendLog } from '../App/Main/appendLog'
import { defaultQuickLookShortcut } from '../Shared/Kernel/defaultQuickLookShortcut'
import {
  displayForPoint,
  isMainWindowMissing,
  launcherDiagnostics,
  launcherFocus,
  launcherSize,
  launcherSpaceBehavior,
  placeWindow,
  swapShortcut
} from '../Modules/QuickLook'
import { storedQuickLookShortcut } from '../Shared/Kernel/storedQuickLookShortcut'

// Fallback when settings.json has none. The renderer's DEFAULT_QUICKLOOK_SHORTCUT
// resolves from the same table, so the two cannot disagree.
const DEFAULT_ACCELERATOR = defaultQuickLookShortcut(process.platform)

let win = null
// The accelerator currently registered, so a change unregisters exactly it.
let currentAccelerator = null
// Injected by registerQuickLook, so this module never owns the main window.
let createMain = null

function build() {
  const w = new BrowserWindow({
    // The card is flat and fills the window, so these are its exact dimensions.
    ...launcherSize(),
    show: false,
    frame: false,
    // The launcher is summoned OVER another app, so it is showing while Diff Bro
    // is not the active app. Without this macOS spends the first click on
    // activating the window and never delivers it — every row and button in the
    // card ignored the first press.
    acceptsFirstMouse: true,
    transparent: true,
    backgroundColor: '#00000000',
    resizable: false,
    movable: true, // frameless: the drag bands (ui.css) are its only handle
    minimizable: false,
    maximizable: false,
    fullscreenable: false,
    skipTaskbar: true,
    alwaysOnTop: true,
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      devTools: !app.isPackaged,
      spellcheck: false
    }
  })

  const space = launcherSpaceBehavior(process.platform)
  if (space) {
    w.setAlwaysOnTop(true, space.level)
    w.setVisibleOnAllWorkspaces(space.visibleOnAllWorkspaces, {
      visibleOnFullScreen: space.visibleOnFullScreen
    })
  }

  // Cloned from window.js: never open external links or navigate away.
  w.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
  w.webContents.on('will-navigate', (e, url) => {
    if (!DEV_URL || !url.startsWith(DEV_URL)) e.preventDefault()
  })

  // Spotlight-like: hide on click-away. Kept warm (hidden, never destroyed).
  w.on('blur', () => w.hide())

  if (DEV_URL) {
    w.loadURL(`${DEV_URL}/quicklook.html`)
  } else {
    w.loadFile(join(__dirname, '../renderer/quicklook.html'))
  }
  return w
}

function ensure() {
  if (!win || win.isDestroyed()) win = build()
  return win
}

function mainWindow() {
  return BrowserWindow.getAllWindows().find((w) => w !== win) ?? null
}

/**
 * Whether a window is the launcher. It holds no document and never wires
 * onMenuAction, so a menu action routed to it is simply dropped.
 * @param {import('electron').BrowserWindow|null} candidate
 */
export const isLauncher = (candidate) => !!candidate && candidate === win

// Also ends the un-focusable state hideLauncher leaves behind, without which
// focus() below is a silent no-op.
export function ensureMainWindow() {
  launcherFocus.allowMainFocus(mainWindow())
  const main = isMainWindowMissing(BrowserWindow.getAllWindows(), win)
    ? createMain?.()
    : mainWindow()
  if (!main) return null
  if (main.isMinimized()) main.restore()
  main.show()
  // macOS: focus() raises a window inside the app but does not activate the app
  // or switch to the Space the window lives on, so a Dock click or a second
  // launch from elsewhere looks like nothing happened.
  if (process.platform === 'darwin') app.focus({ steal: true })
  main.focus()
  return main
}

// Diagnostics only (source 'quicklook', not an error): captures the display/window
// layout at each summon/dismiss so an intermittent "main window rises with the
// overlay" report can be correlated against a real multi-display state.
function logDiag(event, displays, cursor, launcher) {
  const m = mainWindow()
  const main = m && {
    visible: m.isVisible(),
    minimized: m.isMinimized(),
    focused: m.isFocused(),
    bounds: m.getBounds()
  }
  appendLog({
    source: 'quicklook',
    level: 'info',
    message: `launcher ${event}`,
    context: launcherDiagnostics({ event, displays, cursor, main, launcher })
  })
}

// Repositioned every summon onto the display holding the pointer.
function reveal() {
  const w = ensure()
  const point = screen.getCursorScreenPoint()
  const displays = screen.getAllDisplays()
  const display = displayForPoint(displays, point) ?? screen.getPrimaryDisplay()
  const size = launcherSize(display.workArea)
  const { x, y } = placeWindow(display.workArea, size)
  logDiag('reveal', displays, point, { x, y, ...size })
  resize(w, { x, y, ...size })
  // Separate Pinia instance — the renderer re-reads its library and refocuses.
  w.webContents.send('quicklook:show')
  w.show()
  w.focus()
}

function dismiss() {
  logDiag('hide', screen.getAllDisplays(), screen.getCursorScreenPoint(), win?.getBounds())
  launcherFocus.hide({ launcher: win, main: mainWindow(), platform: process.platform })
}

// `resizable: false` locks the size on Windows, so it is lifted for the write only.
function resize(w, bounds) {
  w.setResizable(true)
  w.setBounds(bounds)
  w.setResizable(false)
}

export function toggleQuickLook() {
  const w = ensure()
  if (w.isVisible()) dismiss()
  else reveal()
}

// Global-shortcut entry point only (menu/IPC toggle unconditionally): the one
// thing it must not interrupt is the Settings capture field, where the chord
// being typed IS the input.
function onShortcut() {
  if (!ensure().isVisible() && launcherFocus.isCapturing()) return
  toggleQuickLook()
}

// Hand a chosen result to the main window on its own channel (menu:action stays
// a plain-string channel, so the id travels separately).
function openInMain(payload) {
  win?.hide()
  const main = ensureMainWindow()
  if (!main) return
  const send = () => main.webContents.send('quicklook:openInMain', payload)
  // A window we just created has no listener yet, so the payload would be lost.
  if (main.webContents.isLoading()) main.webContents.once('did-finish-load', send)
  else send()
}

// 'invalid' = the string is not a registerable binding; 'unavailable' = another
// app already holds the combo. On either, the working shortcut is left alone.
function registerShortcut(accel) {
  const res = swapShortcut({
    current: currentAccelerator,
    next: accel,
    hasRegistered: (accelerator) => globalShortcut.register(accelerator, onShortcut),
    unregister: (accelerator) => globalShortcut.unregister(accelerator)
  })
  currentAccelerator = res.current
  return res.ok ? { ok: true } : { ok: false, error: res.error }
}

export function registerQuickLook(openMainWindow) {
  createMain = openMainWindow
  const res = registerShortcut(
    storedQuickLookShortcut(readSettings()?.quickLookShortcut, DEFAULT_ACCELERATOR)
  )
  if (!res.ok) registerShortcut(DEFAULT_ACCELERATOR)
  ipcMain.handle('quicklook:toggle', () => toggleQuickLook())
  ipcMain.handle('quicklook:setShortcut', (_e, accel) => registerShortcut(accel))
  ipcMain.handle('quicklook:hide', () => dismiss())
  ipcMain.handle('quicklook:open', (_e, payload) => openInMain(payload))
  // Process-wide OS registrations — release on quit.
  app.on('will-quit', () => globalShortcut.unregisterAll())
}

// Called from index.js on the main window's 'closed': a lingering hidden launcher
// would keep a window alive and block window-all-closed (Windows/Linux).
export function destroyQuickLook() {
  if (win && !win.isDestroyed()) win.destroy()
  win = null
}

// A plain yes or no and nothing else: it turns an existing behaviour on
// and off, and names no window, no path and no key.
export function registerQuickLookFocusIpc() {
  ipcMain.on('quicklook:capturing-shortcut', (event, stated) => {
    launcherFocus.arm(stated, (forget) => event.sender.once('destroyed', forget))
  })
}
