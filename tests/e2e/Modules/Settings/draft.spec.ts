import type { Locator, Page } from '@playwright/test'
import {
  expect,
  firstReadyPage,
  freshProfileDir,
  launchApp,
  openSettings,
  openSettingsPage,
  test
} from '../../Support/fixtures.ts'

const settingsDialog = (page: Page): Locator =>
  page.getByRole('dialog', { name: 'Settings', exact: true })
const shownTheme = (page: Page): Promise<string | undefined> =>
  page.evaluate(() => document.documentElement.dataset['theme'])
const rowTags = (page: Page): Locator =>
  settingsDialog(page).getByRole('checkbox', { name: 'Show tags on sidebar rows' })
const actionNamed = (page: Page, name: string): Locator =>
  settingsDialog(page)
    .locator(':scope > .dialog-actions')
    .getByRole('button', { name, exact: true })

const WAYS_OUT: readonly (readonly [string, (page: Page) => Promise<void>])[] = [
  ['Escape', (page): Promise<void> => page.keyboard.press('Escape')],
  ['Cancel', (page): Promise<void> => actionNamed(page, 'Cancel').click()],
  [
    'the X',
    (page): Promise<void> =>
      settingsDialog(page).locator(':scope > .dialog-header .dialog-close').click()
  ]
]

for (const [way, leave] of WAYS_OUT) {
  test(`${way} closes over an unsaved change without asking, and drops it`, async ({ page }) => {
    await openSettingsPage(page, 'Behaviour')
    await expect(rowTags(page)).toBeChecked()
    await rowTags(page).uncheck()
    await leave(page)
    await expect(settingsDialog(page)).toBeHidden()
    await expect(page.getByRole('dialog')).toHaveCount(0)

    await openSettingsPage(page, 'Behaviour')
    await expect(rowTags(page)).toBeChecked()
    await expect(actionNamed(page, 'Save')).toBeDisabled()
  })
}

test('the footer says Close, Cancel over a change, and the X still says Close', async ({
  page
}) => {
  await openSettingsPage(page, 'Behaviour')
  const dialog = settingsDialog(page)
  await expect(dialog.locator(':scope > .dialog-actions button')).toHaveText(['Close', 'Save'])
  await rowTags(page).uncheck()
  await expect(dialog.locator(':scope > .dialog-actions button')).toHaveText(['Cancel', 'Save'])
  await expect(dialog.locator(':scope > .dialog-header .dialog-close')).toHaveAttribute(
    'aria-label',
    'Close'
  )
})

test('a theme previews live, and Escape puts the saved one back', async ({ page }) => {
  await openSettings(page)
  await settingsDialog(page).locator('.theme-tile', { hasText: 'Nord' }).click()
  // The switch cross-fades, so the theme lands a frame after the click.
  await expect.poll(() => shownTheme(page)).toBe('nord')
  await page.keyboard.press('Escape')
  await expect(settingsDialog(page)).toBeHidden()
  await expect.poll(() => shownTheme(page)).toBe('light')
})

test('Save keeps the change once the dialog is closed and opened again', async ({ page }) => {
  await openSettingsPage(page, 'Behaviour')
  await rowTags(page).uncheck()
  await actionNamed(page, 'Save').click()
  await expect(actionNamed(page, 'Save')).toBeDisabled()
  await page.keyboard.press('Escape')
  await expect(settingsDialog(page)).toBeHidden()

  await openSettingsPage(page, 'Behaviour')
  await expect(rowTags(page)).not.toBeChecked()
})

test('Escape gives up a shortcut being captured before it closes Settings', async ({ page }) => {
  await openSettingsPage(page, 'Quick look-up')
  const field = settingsDialog(page).locator('.capture-field')
  await field.click()
  await expect(field).toHaveClass(/capturing/)
  await page.keyboard.press('Escape')
  await expect(field).not.toHaveClass(/capturing/)
  await expect(settingsDialog(page)).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(settingsDialog(page)).toBeHidden()
})

test('starting a tour from Settings drops an unsaved change', async ({ page }) => {
  await openSettingsPage(page, 'Behaviour')
  await rowTags(page).uncheck()
  await openSettingsPage(page, 'Tours')
  await settingsDialog(page)
    .locator('[data-tour-row="snippets"]')
    .getByRole('button', { name: 'Start' })
    .click()
  await expect(settingsDialog(page)).toBeHidden()
  await expect(page.locator('.coach-mark')).toBeVisible()
  await expect(page.locator('.dialog-backdrop')).toHaveCount(0)

  await page.locator('.coach-mark').getByRole('button', { name: 'Skip' }).click()
  await expect(page.locator('.coach-mark')).toHaveCount(0)
  await openSettingsPage(page, 'Behaviour')
  await expect(rowTags(page)).toBeChecked()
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
