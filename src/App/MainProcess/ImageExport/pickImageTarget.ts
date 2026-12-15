import { BrowserWindow, dialog } from 'electron'
import { pageMatcherOf } from '../Window/pageMatcherOf'
import { t } from '../Locale/t'

// Where the person wants the picture, asked over the window that asked; null
// when they close the dialog.
export async function pickImageTarget(name: string, caller: unknown): Promise<string | null> {
  const options = {
    title: t('dialog.exportImage'),
    defaultPath: `${name}.png`,
    filters: [{ name: t('fileFilter.png'), extensions: ['png'] }]
  }
  const asking = BrowserWindow.getAllWindows().find(pageMatcherOf(caller))
  const picked = await (asking
    ? dialog.showSaveDialog(asking, options)
    : dialog.showSaveDialog(options))
  return picked.canceled || !picked.filePath ? null : picked.filePath
}
