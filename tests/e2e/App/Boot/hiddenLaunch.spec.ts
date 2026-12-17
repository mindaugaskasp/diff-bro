import type { ElectronApplication } from '@playwright/test'
import { rmSync } from 'node:fs'
import {
  clickAppMenuItem,
  expect,
  freshProfileDir,
  launchApp,
  skipUnlessWindowsMayShow,
  test
} from '../../Support/fixtures.ts'

// The Windows login item's `--hidden`: not a malformed CLI command (that exits), and a
// window built but not shown. Not Windows-gated: the code is platform-independent.

async function isFirstWindowVisible(app: ElectronApplication): Promise<boolean> {
  const page = await app.firstWindow()
  await page.waitForLoadState('domcontentloaded')
  const win = await app.browserWindow(page)
  return win.evaluate((shown: Electron.BrowserWindow) => shown.isVisible())
}

test('--hidden starts in the background with the window built but not shown', async () => {
  const dir = freshProfileDir()
  const app = await launchApp(dir, { args: ['--hidden'] })
  try {
    expect(await isFirstWindowVisible(app)).toBe(false)
  } finally {
    await app.close()
    rmSync(dir, { recursive: true, force: true })
  }
})

test('an ordinary launch still shows its window', async () => {
  skipUnlessWindowsMayShow('an ordinary launch')
  const dir = freshProfileDir()
  const app = await launchApp(dir)
  try {
    expect(await isFirstWindowVisible(app)).toBe(true)
  } finally {
    await app.close()
    rmSync(dir, { recursive: true, force: true })
  }
})

// The tray is Windows-only, so elsewhere its Settings pane must not appear.
test('the Desktop settings pane is absent where there is no tray', async ({ app, page }) => {
  test.skip(process.platform === 'win32', 'the pane is expected here')

  await clickAppMenuItem(app, 'Settings…')
  const dialog = page.getByRole('dialog', { name: 'Settings' })
  await expect(dialog).toBeVisible()
  await expect(dialog.getByRole('button', { name: 'Quick look-up', exact: true })).toBeVisible()
  await expect(dialog.getByRole('button', { name: 'Desktop', exact: true })).toHaveCount(0)

  // Main agrees, so the hidden pane and the absent capability cannot disagree.
  const isTraySupported = await page.evaluate(async (): Promise<unknown> => {
    const traySupported: unknown = Reflect.get(window.api, 'traySupported')
    if (typeof traySupported !== 'function') throw new Error('window.api has no traySupported')
    return Promise.resolve(Reflect.apply(traySupported, window.api, []))
  })
  expect(isTraySupported).toBe(false)
})
