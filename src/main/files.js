// What the Comparison module is lent: Electron's dialogs and clipboard, the
// profile folder, the person's size limits, the Spreadsheet module's reader
// and the export target. The rest of legacy main reaches the read gate here.
import { app, BrowserWindow, clipboard, dialog } from 'electron'
import { VAULT } from '../App/Main/vault'
import { parseXlsx } from '../Modules/Spreadsheet/index'
import { clipboardFilePaths } from '../Modules/Clipboard/index'
import { startComparison } from '../Modules/Comparison/index'
import { t } from '../App/Main/t'
import { exportTarget } from '../Modules/ImageExport/index'

const windowOf = (caller) => BrowserWindow.fromWebContents(caller.sender)

export const comparison = startComparison({
  profileFolder: () => app.getPath('userData'),
  workbookSheets: (bytes, maxInputBytes) => parseXlsx(bytes, { maxInputBytes }).sheets,
  desk: {
    pickFile: async (side, caller) => {
      const { canceled, filePaths } = await dialog.showOpenDialog(windowOf(caller), {
        title: `Select ${side} file`,
        properties: ['openFile']
      })
      return canceled || !filePaths.length ? null : filePaths[0]
    },
    saveFile: async (target, caller) => {
      const { canceled, filePath } = await dialog.showSaveDialog(windowOf(caller), {
        title: t(target.titleKey),
        defaultPath: target.defaultPath,
        filters: target.filters
      })
      return canceled || !filePath ? null : filePath
    },
    isLargeLoadConfirmed: async ({ name, megabytes }, caller) => {
      const { response } = await dialog.showMessageBox(windowOf(caller), {
        type: 'warning',
        title: t('dialog.largeFile.title'),
        message: t('dialog.largeFile.message', { name, size: megabytes }),
        detail: t('dialog.largeFile.detail'),
        buttons: [t('dialog.largeFile.loadAnyway'), t('common.cancel')],
        defaultId: 1,
        cancelId: 1
      })
      return response !== 1
    },
    clipboardPaths: () =>
      clipboardFilePaths({
        textOf: (format) => clipboard.read(format),
        bytesOf: (format) => clipboard.readBuffer(format)
      }),
    sizeLimitMb: (fileType) => VAULT.settings().fileSizeLimitsMb?.[fileType],
    exportTarget
  }
})

export const allowCliPath = (path) => comparison.allowPath(path)
export const mayReadPath = (path) => comparison.mayReadPath(path)
