import type { ElectronApplication, Page } from '@playwright/test'
import { clickAppMenuItem, expect, skipUnlessWindowsMayShow, test } from '../../Support/fixtures.ts'

// macOS keeps the app alive with no window, and the warm launcher holds the window
// count above zero, so a count-based "any windows left?" check never reopened the
// main window. Elsewhere the app quits with its last window. On a Mac:
//   env -u ELECTRON_RUN_AS_NODE E2E_VISIBLE=1 npx playwright test tests/e2e/Modules/QuickLook/windowRecovery.spec.ts
test.skip(process.platform !== 'darwin', 'macOS-only: elsewhere the app quits with its last window')
skipUnlessWindowsMayShow('closes the last window and summons the app back')

const EXAMPLE = 'Example — Mermaid diagram'
// Not its v2, whose name starts the same.
const EXAMPLE_ROW = /Example — Mermaid diagram(?!, v2)/

interface WindowState {
  readonly isQuickLook: boolean
  readonly isVisible: boolean
}

const openWindows = (app: ElectronApplication): Promise<WindowState[]> =>
  app.evaluate(({ BrowserWindow }) =>
    BrowserWindow.getAllWindows().map((shown) => ({
      isQuickLook: shown.webContents.getURL().includes('quicklook'),
      isVisible: shown.isVisible()
    }))
  )

const isMainBack = async (app: ElectronApplication): Promise<boolean> =>
  (await openWindows(app)).some((shown) => !shown.isQuickLook && shown.isVisible)

// Closing the main window also tears down the warm launcher (its 'closed' hook).
const closeMainWindow = (app: ElectronApplication): Promise<void> =>
  app.evaluate(
    ({ BrowserWindow }) =>
      new Promise<void>((resolve) => {
        const main = BrowserWindow.getAllWindows().find(
          (shown) => !shown.webContents.getURL().includes('quicklook')
        )
        if (!main) throw new Error('no main window to close')
        main.once('closed', () => setTimeout(resolve, 400))
        main.close()
      })
  )

// With no window there is no renderer to call window.api; the View menu item shares the shortcut's toggle.
async function launcherAlone(app: ElectronApplication): Promise<Page> {
  const [launcher] = await Promise.all([
    app.waitForEvent('window'),
    clickAppMenuItem(app, 'Quick Look-up')
  ])
  await launcher.waitForLoadState('domcontentloaded')
  expect(await openWindows(app)).toEqual([{ isQuickLook: true, isVisible: true }])
  return launcher
}

test('dock activation reopens the main window when only the warm launcher is left', async ({
  app,
  page
}) => {
  await expect(page.getByText(EXAMPLE, { exact: true })).toBeVisible()
  await closeMainWindow(app)
  expect(await openWindows(app)).toEqual([])

  await launcherAlone(app)

  // What a Dock click sends; Playwright cannot click the Dock itself.
  await app.evaluate(({ app: electronApp }) => electronApp.emit('activate'))

  await expect.poll(() => isMainBack(app), { timeout: 10_000 }).toBe(true)
})

test('choosing a launcher result reopens the main window and still delivers it', async ({
  app,
  page
}) => {
  await expect(page.getByText(EXAMPLE, { exact: true })).toBeVisible()
  await closeMainWindow(app)

  const launcher = await launcherAlone(app)
  await expect(launcher.locator('.ql-input')).toBeVisible()
  await launcher.locator('.ql-input').fill('Mermaid')
  await expect(launcher.locator('.ql-res', { hasText: EXAMPLE_ROW })).toBeVisible()

  const [main] = await Promise.all([app.waitForEvent('window'), launcher.keyboard.press('Enter')])
  await main.waitForLoadState('domcontentloaded')

  // Arrives only because openInMain defers the send to did-finish-load.
  await expect(main.getByRole('dialog')).toBeVisible()
})
