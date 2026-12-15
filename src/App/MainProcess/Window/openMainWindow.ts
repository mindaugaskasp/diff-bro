import type { BrowserWindow } from 'electron'
import { APP_TRAY } from '../Tray/appTray'
import { createWindow } from './createWindow'
import { LAUNCHER } from '../QuickLook/launcher'
import { VAULT } from '../Vault/vault'

// Every main window, not just the first: without this the hidden launcher
// keeps a window alive and blocks quit.
export function openMainWindow(options?: { readonly ['show']?: boolean }): BrowserWindow {
  const window = createWindow(options)
  APP_TRAY.attachCloseToTray(window, () => VAULT.settings()['closeToTray'])
  window.on('closed', LAUNCHER.destroy)
  return window
}
