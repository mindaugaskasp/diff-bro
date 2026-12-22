import { BrowserWindow, app } from 'electron'
import type { AppMenuPorts } from '../../../Modules/AppMenu/index'
import { APP_TRAY } from '../Tray/appTray'
import { fieldOf } from '../Legacy/fieldOf'
import { installMenu } from './installMenu'
import { MAIN_LOCALE } from '../Locale/mainLocale'
import { MENU_LOOK } from './menuLook'
import { reportIssue } from './reportIssue'

interface Page {
  toggleDevTools(): void
}

const isPage = (sender: unknown): sender is Page =>
  typeof fieldOf(sender, 'toggleDevTools') === 'function'

const windowOf = (caller: unknown): unknown => {
  const sender = fieldOf(caller, 'sender')
  return BrowserWindow.getAllWindows().find((open) => open.webContents === sender)
}

export function appMenuPortsOf(): AppMenuPorts {
  return {
    quit: (): void => {
      app.quit()
    },
    version: () => app.getVersion(),
    isPackaged: () => app.isPackaged,
    toggleDevTools: (caller): void => {
      const sender = fieldOf(caller, 'sender')
      if (!app.isPackaged && isPage(sender)) sender.toggleDevTools()
    },
    // The menus are built once from the catalogue, so each is built again.
    setLocale: (locale): void => {
      MAIN_LOCALE.set(locale)
      installMenu()
      APP_TRAY.refreshMenu()
    },
    noteView: (view): void => {
      MENU_LOOK.noteView(view)
      installMenu()
    },
    reportIssue: async (caller, title) => reportIssue(windowOf(caller), title)
  }
}
