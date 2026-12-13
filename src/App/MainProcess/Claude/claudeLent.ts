import {
  BrowserWindow,
  type MessageBoxOptions,
  type MessageBoxReturnValue,
  app,
  dialog
} from 'electron'
import { execFile } from 'node:child_process'
import { mkdirSync, watch } from 'node:fs'
import { homedir } from 'node:os'
import { promisify } from 'node:util'
import type { LegacyClaude } from './LegacyClaude'
import { pageMatcherOf } from '../Window/pageMatcherOf'
import { VAULT } from '../Vault/vault'

const runFile = promisify(execFile)

async function showMessageBox(
  event: unknown,
  options: MessageBoxOptions
): Promise<MessageBoxReturnValue> {
  const asking = BrowserWindow.getAllWindows().find(pageMatcherOf(event))
  return asking ? dialog.showMessageBox(asking, options) : dialog.showMessageBox(options)
}

// What the Claude module is lent: Electron, the vault key and the user's machine.
export const claudeLent: LegacyClaude = {
  profile: () => app.getPath('userData'),
  vaultKey: async () => VAULT.key().catch(() => null),
  showMessageBox,
  launch: () => ({
    exePath: process.execPath,
    appPath: app.isPackaged ? null : app.getAppPath()
  }),
  announceInbox: (): void => {
    for (const open of BrowserWindow.getAllWindows()) open.webContents.send('inbox:changed')
  },
  // The inbox holds proposals the user has not seen: theirs alone to read.
  watchFolder: (directory, onChange): void => {
    mkdirSync(directory, { recursive: true, mode: 0o700 })
    watch(directory, onChange)
  },
  homedir,
  platform: process.platform,
  environment: () => process.env,
  runProgram: async (file, args, options) => runFile(file, args, options)
}
