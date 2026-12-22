import type { ElectronApplication, Locator, Page } from '@playwright/test'
import { enterPasteMode, expect, openMenu, test } from '../../Support/fixtures.ts'
import { clipboardText } from '../../Support/clipboard.ts'

// Native accelerators cannot be synthesised through the renderer, so this drives
// the in-app menu bar, which shares the native menu's action table.
async function pasteCompare(page: Page, left: string, right: string): Promise<void> {
  await enterPasteMode(page)
  await page.getByPlaceholder('Paste or type the original text').fill(left)
  await page.getByPlaceholder('Paste or type the changed text').fill(right)
  await page.getByRole('button', { name: 'Compare', exact: true }).click()
  await expect(page.getByText('What are you comparing?')).toBeHidden()
}

test('Edit → Paste Mode opens the paste panes', async ({ page }) => {
  await openMenu(page, 'Edit', 'Paste Mode')
  await expect(page.getByPlaceholder('Paste or type the original text')).toBeVisible()
})

test('View → Switch to Dark Theme flips the ground, and then offers the way back', async ({
  page
}) => {
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light')
  await openMenu(page, 'View', 'Switch to Dark Theme')
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
  await openMenu(page, 'View', 'Switch to Light Theme')
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light')
})

const viewRow = (page: Page, label: string): Locator =>
  page.locator('.menubar .menu > .dropdown > .item', { hasText: label })

const nativeViewLabels = (app: ElectronApplication): Promise<string[]> =>
  app.evaluate(({ Menu }) => {
    const view = Menu.getApplicationMenu()?.items.find((menu) => menu.label === 'View')
    return (view?.submenu?.items ?? []).map((row) => row.label)
  })

test('View names the sidebar row by what choosing it will do, in both menus', async ({
  app,
  page
}) => {
  test.skip(process.platform === 'darwin', 'macOS draws no in-window menu bar')
  const view = page.locator('.menubar').getByRole('menuitem', { name: 'View', exact: true })
  await view.click()
  await expect(viewRow(page, 'Show Sidebar')).toHaveCount(0)
  await expect.poll(() => nativeViewLabels(app)).toContain('Hide Sidebar')
  await viewRow(page, 'Hide Sidebar').click()
  await expect(page.locator('.sidebar-nav')).toBeHidden()

  await view.click()
  await expect(viewRow(page, 'Hide Sidebar')).toHaveCount(0)
  await expect(viewRow(page, 'Show Sidebar')).toBeVisible()
  await expect.poll(() => nativeViewLabels(app)).toContain('Show Sidebar')
  expect(await nativeViewLabels(app)).not.toContain('Hide Sidebar')
  await viewRow(page, 'Show Sidebar').click()
  await expect(page.locator('.sidebar-nav')).toBeVisible()
})

test('View shows the Quick Look-up keys beside its row', async ({ page }) => {
  test.skip(process.platform === 'darwin', 'macOS draws no in-window menu bar')
  await page.locator('.menubar').getByRole('menuitem', { name: 'View', exact: true }).click()
  await expect(viewRow(page, 'Quick Look-up').locator('kbd')).toHaveText('Ctrl+Alt+Space')
})

test('Edit → Copy → Diff as Patch reaches the clipboard', async ({ app, page }) => {
  await pasteCompare(page, 'one\ntwo', 'one\nTWO')
  await openMenu(page, 'Edit', 'Copy', 'Diff as Patch')
  await expect(page.getByText('Unified diff copied to clipboard.')).toBeVisible()
  await expect.poll(() => clipboardText(app)).toContain('@@')
  const clip = await clipboardText(app)
  expect(clip).toContain('+TWO')
})
