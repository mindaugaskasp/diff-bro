import { BrowserWindow, type OpenDialogOptions, type OpenDialogReturnValue, dialog } from 'electron'
import { mkdirSync, writeFileSync } from 'node:fs'
import { fieldOf } from '../Legacy/fieldOf'
import { logPointerPath } from './logPointerPath'
import { t } from '../Locale/t'

async function pickFolder(caller: unknown): Promise<OpenDialogReturnValue> {
  const sender = fieldOf(caller, 'sender')
  const parent = BrowserWindow.getAllWindows().find((open) => open.webContents === sender)
  const options: OpenDialogOptions = {
    title: t('dialog.chooseLogFolder'),
    properties: ['openDirectory', 'createDirectory']
  }
  return parent ? dialog.showOpenDialog(parent, options) : dialog.showOpenDialog(options)
}

// The folder picked over the asking window, made and pointed at; null when
// none comes back.
export async function chooseLogFolder(caller: unknown): Promise<string | null> {
  const { canceled: isCanceled, filePaths } = await pickFolder(caller)
  const [picked] = filePaths
  if (isCanceled || picked === undefined) return null
  mkdirSync(picked, { recursive: true })
  writeFileSync(logPointerPath(), JSON.stringify({ dir: picked }))
  return picked
}
