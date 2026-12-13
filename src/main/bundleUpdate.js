import { BrowserWindow, app } from 'electron'
import { createUpdateCheck } from '../App/Main/createUpdateCheck'
import { bundlePlistPath } from '../App/Main/bundlePlistPath'
import { bundleVersionAt } from '../App/Main/bundleVersionAt'

// `brew upgrade` swaps the bundle under a running app; focus is when the user comes back to it.
export function watchForBundleUpdate() {
  if (process.platform !== 'darwin' || !app.isPackaged) return
  const check = createUpdateCheck({
    running: app.getVersion(),
    read: () => bundleVersionAt(bundlePlistPath(process.execPath))
  })
  app.on('browser-window-focus', () => {
    const version = check()
    if (!version) return
    for (const win of BrowserWindow.getAllWindows()) win.webContents.send('app:updated', version)
  })
}
