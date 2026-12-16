import type { ElectronApplication, Page } from '@playwright/test'
import { callApi } from './rendererBridge.ts'

const POLLS = 50
const POLL_MS = 100

// Asked of main: a hidden BrowserWindow keeps reporting its document as visible.
const isLauncherShown = (app: ElectronApplication): Promise<boolean> =>
  app.evaluate((electron) =>
    electron.BrowserWindow.getAllWindows().some(
      (win) => win.webContents.getURL().includes('quicklook') && win.isVisible()
    )
  )

async function waitForLauncher(
  app: ElectronApplication,
  page: Page,
  isShown: boolean
): Promise<void> {
  for (let i = 0; i < POLLS && (await isLauncherShown(app)) !== isShown; i++)
    await page.waitForTimeout(POLL_MS)
}

// Put away and summoned again: the launcher re-reads the theme only when shown.
export async function summonAfresh(app: ElectronApplication): Promise<void> {
  const main = app.windows().find((win) => !win.url().includes('quicklook'))
  if (!main) throw new Error('no main window')
  for (const isShown of [false, true]) {
    await callApi(main, 'quickLookToggle')
    await waitForLauncher(app, main, isShown)
  }
}

// It hides whenever something else takes focus, and a hidden window HANGS a screenshot.
export async function launcherPage(app: ElectronApplication, page: Page): Promise<Page> {
  const open = app.windows().find((win) => win.url().includes('quicklook'))
  if (open) {
    if (!(await isLauncherShown(app))) {
      await callApi(page, 'quickLookToggle')
      await waitForLauncher(app, page, true)
    }
    return open
  }
  const [launcher] = await Promise.all([
    app.waitForEvent('window'),
    callApi(page, 'quickLookToggle')
  ])
  await launcher.waitForLoadState('domcontentloaded')
  await launcher.waitForTimeout(200)
  return launcher
}
