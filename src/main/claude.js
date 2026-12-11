// What the Claude module is lent: Electron, the vault key and the inbox.
import { BrowserWindow, app, dialog } from 'electron'
import { execFile } from 'node:child_process'
import { mkdirSync, watch } from 'fs'
import { homedir } from 'os'
import { promisify } from 'util'
import { getVaultKey } from './vault'
import * as inbox from './inboxStore'

export const claudeLent = {
  profile: () => app.getPath('userData'),
  vaultKey: () => getVaultKey().catch(() => null),
  inbox,
  showMessageBox: (event, options) =>
    dialog.showMessageBox(BrowserWindow.fromWebContents(event.sender) ?? undefined, options),
  launch: () => ({
    exePath: process.execPath,
    appPath: app.isPackaged ? null : app.getAppPath()
  }),
  announceInbox: () => {
    for (const w of BrowserWindow.getAllWindows()) w.webContents.send('inbox:changed')
  },
  watchFolder: (directory, onChange) => {
    mkdirSync(directory, { recursive: true, mode: 0o700 })
    watch(directory, onChange)
  },
  homedir,
  platform: process.platform,
  environment: () => process.env,
  runProgram: promisify(execFile)
}
