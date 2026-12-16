import type { Locator, Page } from '@playwright/test'
import {
  expect,
  firstReadyPage,
  freshProfileDir,
  launchApp,
  openSettings,
  test
} from '../../Support/fixtures.ts'

const settingsDialog = (page: Page): Locator =>
  page.getByRole('dialog', { name: 'Settings', exact: true })
const shownTheme = (page: Page): Promise<string | undefined> =>
  page.evaluate(() => document.documentElement.dataset['theme'])

test('a change previews live but is dropped unless saved', async ({ page }) => {
  await openSettings(page)
  const dialog = settingsDialog(page)
  await dialog.locator('.theme-tile', { hasText: 'Nord' }).click()
  // The switch cross-fades, so the theme lands a frame after the click.
  await expect.poll(() => shownTheme(page)).toBe('nord')

  await dialog
    .locator('.dialog-actions')
    .getByRole('button', { name: 'Close', exact: true })
    .click()
  const ask = page.getByRole('dialog', { name: 'Save your settings?' })
  await expect(ask).toBeVisible()
  await ask.getByRole('button', { name: 'Discard' }).click()
  await expect(dialog).toBeHidden()
  await expect.poll(() => shownTheme(page)).toBe('light')
})

test('closing with nothing changed does not ask', async ({ page }) => {
  await openSettings(page)
  await settingsDialog(page)
    .locator('.dialog-actions')
    .getByRole('button', { name: 'Close', exact: true })
    .click()
  await expect(settingsDialog(page)).toBeHidden()
})

test('Keep editing leaves the draft open', async ({ page }) => {
  await openSettings(page)
  const dialog = settingsDialog(page)
  await dialog.locator('.theme-tile', { hasText: 'Nord' }).click()
  await dialog
    .locator('.dialog-actions')
    .getByRole('button', { name: 'Close', exact: true })
    .click()
  await page.getByRole('button', { name: 'Keep editing' }).click()
  await expect(dialog).toBeVisible()
  await expect.poll(() => shownTheme(page)).toBe('nord')
})

test('Save keeps the change across a relaunch; an unsaved one is gone', async () => {
  const dir = freshProfileDir()
  let app = await launchApp(dir)
  let page = await firstReadyPage(app)
  await openSettings(page)
  const dialog = settingsDialog(page)
  await dialog.locator('.theme-tile', { hasText: 'Nord' }).click()
  await dialog.getByRole('button', { name: 'Save', exact: true }).click()
  await dialog.locator('.theme-tile', { hasText: 'Sepia' }).click()
  await app.close()

  app = await launchApp(dir)
  page = await firstReadyPage(app)
  await expect.poll(() => shownTheme(page)).toBe('nord')
  await app.close()
})

test('the sample text follows the zoom', async ({ page }) => {
  await openSettings(page)
  const dialog = settingsDialog(page)
  const sample = dialog.locator('.font-preview')
  const fontSize = (): Promise<number> =>
    sample.evaluate((preview) => Number.parseFloat(getComputedStyle(preview).fontSize))
  const before = await fontSize()
  await dialog.getByRole('button', { name: 'Zoom in', exact: true }).click()
  await expect.poll(fontSize).toBeGreaterThan(before)
})
