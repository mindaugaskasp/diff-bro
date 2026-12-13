import {
  BrowserWindow,
  type MessageBoxOptions,
  type MessageBoxReturnValue,
  type OpenDialogOptions,
  type OpenDialogReturnValue,
  app,
  dialog
} from 'electron'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { fieldOf } from './fieldOf'
import { isSecretSnippet } from './isSecretSnippet'
import type { LegacyRunner, LegacySender } from './LegacyMain'
import { pageMatcherOf } from './pageMatcherOf'

const isSender = (candidate: unknown): candidate is LegacySender =>
  typeof fieldOf(candidate, 'id') === 'number'

function senderOf(event: unknown): LegacySender {
  const sender = fieldOf(event, 'sender')
  if (!isSender(sender)) throw new Error('no page sent this')
  return sender
}

async function showMessageBox(
  event: unknown,
  options: MessageBoxOptions
): Promise<MessageBoxReturnValue> {
  const asking = BrowserWindow.getAllWindows().find(pageMatcherOf(event))
  return asking ? dialog.showMessageBox(asking, options) : dialog.showMessageBox(options)
}

async function showOpenDialog(
  event: unknown,
  options: OpenDialogOptions
): Promise<OpenDialogReturnValue> {
  const asking = BrowserWindow.getAllWindows().find(pageMatcherOf(event))
  return asking ? dialog.showOpenDialog(asking, options) : dialog.showOpenDialog(options)
}

// What the Runner module is lent: Electron's dialogs over the asking window,
// the profile's runners file, and the library.
export const runnerLent: LegacyRunner = {
  settingsFile: () => join(app.getPath('userData'), 'runners.json'),
  isSecretSnippet,
  senderOf,
  showMessageBox,
  showOpenDialog,
  homedir
}
