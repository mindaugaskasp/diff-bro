import { Menu, type MenuItemConstructorOptions, Tray, app, nativeImage } from 'electron'
import { readFileSync } from 'node:fs'
import trayIcon from '../../../../resources/tray.png?asset'
import { hasTray } from './hasTray'
import { shouldHideOnClose } from './shouldHideOnClose'
import { t } from '../Locale/t'
import { trayMenuRows } from './trayMenuRows'

interface TrayHandlers {
  readonly openMainWindow?: () => void
  readonly toggleQuickLook?: () => void
}

interface ClosingWindow {
  on(event: 'close', listener: (closing: { preventDefault(): void }) => void): unknown
  hide(): void
}

const held: { tray: Tray | null; isQuitting: boolean; actions: Map<string, () => void> } = {
  tray: null,
  isQuitting: false,
  actions: new Map()
}

function trayMenu(): MenuItemConstructorOptions[] {
  return trayMenuRows().map(({ id, labelKey }) =>
    labelKey === null
      ? { type: 'separator' }
      : { label: t(labelKey), click: (): void => held.actions.get(id)?.() }
  )
}

function destroyTray(): void {
  held.tray?.destroy()
  held.tray = null
}

function markQuitting(): void {
  held.isQuitting = true
}

function exit(): void {
  markQuitting()
  app.quit()
}

function actionsOf(handlers: TrayHandlers): Map<string, () => void> {
  const given: [string, (() => void) | undefined][] = [
    ['open', handlers.openMainWindow],
    ['quickLook', handlers.toggleQuickLook],
    ['exit', exit]
  ]
  return new Map(given.flatMap(([id, action]) => (action ? [[id, action] as const] : [])))
}

function install(handlers: TrayHandlers): Tray | null {
  if (!hasTray(process.platform) || held.tray) return null
  held.actions = actionsOf(handlers)
  // Through fs, which reads inside app.asar; a bare path leaves that to the image loader.
  const tray = new Tray(nativeImage.createFromBuffer(readFileSync(trayIcon)))
  held.tray = tray
  tray.setToolTip(t('tray.tooltip'))
  tray.setContextMenu(Menu.buildFromTemplate(trayMenu()))
  tray.on('click', () => held.actions.get('open')?.())
  // Windows keeps a ghost icon for a process that exits without releasing it.
  app.on('will-quit', destroyTray)
  return tray
}

// The Windows notification-area icon. Closing hides the window so the global
// shortcut survives it, which is why the tray offers both a way back and a way out.
export const APP_TRAY = {
  // Every route out of the app says so first: without it, Exit would hide the
  // window and leave the process alive.
  markQuitting,
  // The setting is read at the moment of the close.
  attachCloseToTray: (window: ClosingWindow, closeToTray: () => unknown): void => {
    window.on('close', (closing) => {
      const setting = closeToTray()
      const isHidden = shouldHideOnClose({
        platform: process.platform,
        closeToTray: typeof setting === 'boolean' ? setting : undefined,
        quitting: held.isQuitting
      })
      if (!isHidden) return
      closing.preventDefault()
      window.hide()
    })
  },
  install,
  // Built from the catalogue, so a language change rebuilds it.
  refreshMenu: (): void => {
    held.tray?.setContextMenu(Menu.buildFromTemplate(trayMenu()))
  }
}
