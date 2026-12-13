import { app, type WebPreferences } from 'electron'
import { join } from 'node:path'

// Every window's page: sandboxed and isolated, no Node, and no spellchecker,
// which downloads its dictionaries. DevTools in a dev run only.
export function hardenedPreferences(): WebPreferences {
  return {
    preload: join(__dirname, '../preload/index.js'),
    contextIsolation: true,
    nodeIntegration: false,
    sandbox: true,
    devTools: !app.isPackaged,
    spellcheck: false
  }
}
