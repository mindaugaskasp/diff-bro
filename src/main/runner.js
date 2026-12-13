// What the Runner module is lent while the rest of main is legacy: Electron's
// dialogs over the asking window, the profile's runners file, and the library.
import { app, BrowserWindow, dialog } from 'electron'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { VAULT } from '../App/Main/vault'
import { entriesOf, isSecretEntry, parsedStore as parseStore } from '../Modules/Vault/index'

const windowOf = (event) => BrowserWindow.fromWebContents(event.sender)

export const runnerLent = {
  settingsFile: () => join(app.getPath('userData'), 'runners.json'),
  isSecretSnippet: (id) =>
    entriesOf(parseStore(VAULT.storeText('snippets'))).some(
      (entry) => entry.id === id && isSecretEntry(entry)
    ),
  senderOf: (event) => event.sender,
  showMessageBox: (event, options) => dialog.showMessageBox(windowOf(event), options),
  showOpenDialog: (event, options) => dialog.showOpenDialog(windowOf(event), options),
  homedir
}
