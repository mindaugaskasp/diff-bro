import { BrowserWindow, app } from 'electron'
import { bundlePlistPath } from './bundlePlistPath'
import { bundleVersionAt } from './bundleVersionAt'
import { createUpdateCheck } from './createUpdateCheck'

// `brew upgrade` swaps the bundle under a running app; focus is when the user comes back to it.
export function watchForBundleUpdate(): void {
  if (process.platform !== 'darwin' || !app.isPackaged) return
  const check = createUpdateCheck({
    running: app.getVersion(),
    ['read']: () => bundleVersionAt(bundlePlistPath(process.execPath))
  })
  app.on('browser-window-focus', () => {
    const version = check()
    if (version === null) return
    for (const open of BrowserWindow.getAllWindows()) open.webContents.send('app:updated', version)
  })
}
