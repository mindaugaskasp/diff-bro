import { Menu, type MenuItemConstructorOptions, app, systemPreferences } from 'electron'
import { editMenu } from './editMenu'
import { fileMenu } from './fileMenu'
import { helpMenu } from './helpMenu'
import { reportIssue } from './reportIssue'
import { securityMenu } from './securityMenu'
import { sendMenuAction } from './sendMenuAction'
import { toolsMenu } from './toolsMenu'
import { viewMenu } from './viewMenu'

// AppKit injects Start Dictation, a network service, and Emoji & Symbols;
// each has a user default that turns it off.
function disableInjectedMacRows(): void {
  systemPreferences.setUserDefault('NSDisabledDictationMenuItem', 'boolean', true)
  systemPreferences.setUserDefault('NSDisabledCharacterPaletteMenuItem', 'boolean', true)
}

function onReportIssue(...[, window]: readonly unknown[]): void {
  void reportIssue(window, undefined)
}

// The application menu, built from the catalogue, so a language change builds
// it again. It keeps the shortcuts working where the window draws its own
// menu bar; every accelerator has its twin in the renderer's.
export function installMenu(): void {
  const isMac = process.platform === 'darwin'
  if (isMac) disableInjectedMacRows()
  const send = sendMenuAction
  const template: MenuItemConstructorOptions[] = [
    ...(isMac ? [{ role: 'appMenu' as const }] : []),
    fileMenu(send, isMac),
    editMenu(send, isMac),
    // DevTools ship in a dev run only.
    viewMenu(send, !app.isPackaged),
    securityMenu(send),
    toolsMenu(send),
    helpMenu({ send, version: app.getVersion(), onReportIssue })
  ]
  Menu.setApplicationMenu(Menu.buildFromTemplate(template))
}
