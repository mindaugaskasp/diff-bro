import type { Locator, Page } from '@playwright/test'
import { expect, openMenu, openSettings, openSettingsPage, test } from '../../Support/fixtures.ts'

const dialogOf = (page: Page): Locator => page.getByRole('dialog', { name: 'Settings' })
const pageEntry = (page: Page, name: string): Locator =>
  dialogOf(page).locator('.settings-nav').getByRole('button', { name, exact: true })
const heading = (page: Page, name: string): Locator =>
  dialogOf(page).locator('.settings-nav .nav-heading', { hasText: name })

async function boundsOf(box: Locator): Promise<{ x: number; height: number }> {
  const bounds = await box.boundingBox()
  if (bounds === null) throw new Error('a Settings nav entry is off screen')
  return bounds
}

// The groups once folded, showing four of twelve pages at a time.
test('every page is listed under its group, one click from any other', async ({ page }) => {
  await openSettings(page)
  await expect(pageEntry(page, 'Appearance')).toHaveAttribute('aria-current', 'page')
  for (const name of ['General', 'Integrations', 'Data']) {
    await expect(heading(page, name)).toBeVisible()
  }
  await expect(dialogOf(page).locator('.settings-nav [aria-expanded]')).toHaveCount(0)
  for (const name of ['Behaviour', 'Quick look-up', 'Languages', 'Network', 'Storage', 'Logs']) {
    await expect(pageEntry(page, name)).toBeVisible()
  }

  await pageEntry(page, 'Storage').click()
  await expect(pageEntry(page, 'Storage')).toHaveAttribute('aria-current', 'page')
  await expect(dialogOf(page).getByRole('heading', { name: 'Data folder' })).toBeVisible()
  await pageEntry(page, 'Appearance').click()
  await expect(pageEntry(page, 'Appearance')).toHaveAttribute('aria-current', 'page')
})

test('a page lines up with its group heading, at the small control height, and the rail never scrolls', async ({
  page
}) => {
  await openSettings(page)
  const group = await boundsOf(heading(page, 'General'))
  const child = await boundsOf(pageEntry(page, 'Behaviour'))
  expect(Math.round(child.x - group.x)).toBe(0)
  expect(Math.round(child.height)).toBe(26)
  const rail = dialogOf(page).locator('.settings-nav')
  expect(await rail.evaluate((nav) => nav.scrollHeight - nav.clientHeight)).toBe(0)
})

const CONTENT: readonly (readonly [string, (dialog: Locator) => Locator])[] = [
  ['Appearance', (dialog): Locator => dialog.getByRole('button', { name: 'Use the Light theme' })],
  ['Behaviour', (dialog): Locator => dialog.getByText('Show tags on sidebar rows')],
  ['Tours', (dialog): Locator => dialog.getByRole('heading', { name: 'Tours', exact: true })],
  ['Quick look-up', (dialog): Locator => dialog.getByRole('heading', { name: 'Quick look-up' })],
  [
    'Languages',
    (dialog): Locator => dialog.getByRole('heading', { name: 'Languages', exact: true })
  ],
  [
    'Claude',
    (dialog): Locator =>
      dialog.getByRole('checkbox', { name: 'Let Claude apps on this computer use Diff Bro' })
  ],
  ['Terminal', (dialog): Locator => dialog.locator('.cli-list')],
  ['Email', (dialog): Locator => dialog.locator('.email-settings')],
  ['Storage', (dialog): Locator => dialog.getByRole('heading', { name: 'Data folder' })],
  ['Limits', (dialog): Locator => dialog.getByRole('spinbutton', { name: 'Spreadsheet MB' })],
  ['Logs', (dialog): Locator => dialog.getByRole('heading', { name: 'Logs' })]
]

test('every former tab is reachable as a page', async ({ page }) => {
  for (const [name, content] of CONTENT) {
    const dialog = await openSettingsPage(page, name)
    await expect(content(dialog), name).toBeVisible()
  }
})

test('the Behaviour page holds the sound and window switches', async ({ page }) => {
  const dialog = await openSettingsPage(page, 'Behaviour')
  await expect(dialog.getByText('Play a shutter sound when a diff image is captured')).toBeVisible()
  const windows = dialog.locator('.setting-toggle', {
    hasText: /^\s*Maximize tool and snippet windows\s*$/
  })
  await expect(windows).toBeVisible()
  await expect(windows.locator('+ .setting-note')).toHaveText(
    'Off: each window opens at the size you left it.'
  )
})

test("Fun's switch lives in Appearance and the Fun page is gone", async ({ page }) => {
  const dialog = await openSettingsPage(page, 'Appearance')
  const toggle = dialog.locator('.setting-toggle', { hasText: 'Use a random theme each day' })
  await expect(toggle).toBeVisible()
  await expect(dialog.getByText('Changes at midnight.', { exact: true })).toBeVisible()
  await toggle.locator('input').check()
  await expect(toggle.locator('input')).toBeChecked()

  await expect(dialog.getByRole('button', { name: 'Fun', exact: true })).toHaveCount(0)
})

test('Desktop is a General page on Windows only', async ({ page }) => {
  await openSettings(page)
  await expect(pageEntry(page, 'Quick look-up')).toBeVisible()
  await expect(pageEntry(page, 'Desktop')).toHaveCount(process.platform === 'win32' ? 1 : 0)
})

test('the Terminal command lands on Terminal', async ({ page }) => {
  await openMenu(page, 'Help', 'Terminal Commands & Setup')
  await expect(dialogOf(page)).toBeVisible()
  await expect(pageEntry(page, 'Terminal')).toHaveAttribute('aria-current', 'page')
  await expect(dialogOf(page).locator('.cli-list')).toBeVisible()
})
