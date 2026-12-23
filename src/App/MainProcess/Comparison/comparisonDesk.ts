import { BrowserWindow, type FileFilter, type OpenDialogOptions, dialog } from 'electron'
import { clipboardFilePaths } from '../../../Modules/Clipboard/index'
import type { ComparisonPorts } from '../../../Modules/Comparison/index'
import { SYSTEM_CLIPBOARD } from '../Clipboard/systemClipboard'
import { exportTarget } from '../../../Modules/ImageExport/index'
import { fieldOf } from '../Legacy/fieldOf'
import { pageMatcherOf } from '../Window/pageMatcherOf'
import { PASTE_GESTURES } from './pasteGestures'
import { t } from '../Locale/t'
import { VAULT } from '../Vault/vault'

type Desk = ComparisonPorts['desk']

const CANCEL = 1

const SIDE_TITLE_KEYS: ReadonlyMap<unknown, string> = new Map([
  ['left', 'dialog.pickFile.left'],
  ['right', 'dialog.pickFile.right']
])

async function pickedPaths(options: OpenDialogOptions, caller: unknown): Promise<string[]> {
  const asking = BrowserWindow.getAllWindows().find(pageMatcherOf(caller))
  const picked = await (asking
    ? dialog.showOpenDialog(asking, options)
    : dialog.showOpenDialog(options))
  return picked.canceled ? [] : picked.filePaths
}

async function pickFile(side: unknown, caller: unknown): Promise<string | null> {
  const title = t(SIDE_TITLE_KEYS.get(side) ?? 'dialog.pickFile.other')
  const [path] = await pickedPaths({ title, properties: ['openFile'] }, caller)
  return path ?? null
}

const pickFiles = async (caller: unknown): Promise<string[]> =>
  pickedPaths(
    { title: t('dialog.pickFile.pair'), properties: ['openFile', 'multiSelections'] },
    caller
  )

const filtersOf = (target: Parameters<Desk['saveFile']>[0]): FileFilter[] =>
  target.filters.map(({ name, extensions }) => ({ name, extensions: [...extensions] }))

async function saveFile(...[target, caller]: Parameters<Desk['saveFile']>): Promise<string | null> {
  const options = {
    title: t(target.titleKey),
    defaultPath: target.defaultPath,
    filters: filtersOf(target)
  }
  const asking = BrowserWindow.getAllWindows().find(pageMatcherOf(caller))
  const picked = await (asking
    ? dialog.showSaveDialog(asking, options)
    : dialog.showSaveDialog(options))
  return picked.canceled || !picked.filePath ? null : picked.filePath
}

async function isLargeLoadConfirmed(
  ...[{ name, megabytes }, caller]: Parameters<Desk['isLargeLoadConfirmed']>
): Promise<boolean> {
  const question = {
    type: 'warning' as const,
    title: t('dialog.largeFile.title'),
    message: t('dialog.largeFile.message', { name, size: megabytes }),
    detail: t('dialog.largeFile.detail'),
    buttons: [t('dialog.largeFile.loadAnyway'), t('common.cancel')],
    defaultId: CANCEL,
    cancelId: CANCEL
  }
  const asking = BrowserWindow.getAllWindows().find(pageMatcherOf(caller))
  const { response } = await (asking
    ? dialog.showMessageBox(asking, question)
    : dialog.showMessageBox(question))
  return response !== CANCEL
}

function announceReading(caller: unknown): void {
  BrowserWindow.getAllWindows().find(pageMatcherOf(caller))?.webContents.send('file:reading')
}

// Electron's dialogs over the asking window, the clipboard's file flavours,
// the person's size limits and the export target.
export const COMPARISON_DESK: Desk = {
  pickFile,
  pickFiles,
  saveFile,
  isLargeLoadConfirmed,
  announceReading,
  clipboardPaths: async () => clipboardFilePaths(SYSTEM_CLIPBOARD.flavours()),
  isPasteGesture: (caller) => PASTE_GESTURES.hasFreshPaste(fieldOf(caller, 'sender')),
  sizeLimitMb: (fileType) => fieldOf(VAULT.settings()['fileSizeLimitsMb'], fileType),
  exportTarget
}
