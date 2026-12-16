import type { Locator, Page } from '@playwright/test'
import { expect, openMenu, openSettings, openSettingsPage, test } from '../../Support/fixtures.ts'

const dialogOf = (page: Page): Locator => page.getByRole('dialog', { name: 'Settings' })
const groupRow = (page: Page, name: string): Locator =>
  dialogOf(page).locator('.settings-nav').getByRole('button', { name, exact: true })
const pageEntry = groupRow

async function boundsOf(box: Locator): Promise<{ x: number; height: number }> {
  const bounds = await box.boundingBox()
  if (bounds === null) throw new Error('a Settings nav entry is off screen')
  return bounds
}

test('groups fold and unfold, and the open group follows the page', async ({ page }) => {
  await openSettings(page)
  await expect(groupRow(page, 'General')).toHaveAttribute('aria-expanded', 'true')
  await expect(groupRow(page, 'Integrations')).toHaveAttribute('aria-expanded', 'false')
  await expect(groupRow(page, 'Data')).toHaveAttribute('aria-expanded', 'false')
  await expect(pageEntry(page, 'Appearance')).toHaveAttribute('aria-current', 'page')
  await expect(pageEntry(page, 'Storage')).toHaveCount(0)

  await groupRow(page, 'Data').click()
  await expect(pageEntry(page, 'Storage')).toHaveAttribute('aria-current', 'page')
  await expect(dialogOf(page).getByRole('heading', { name: 'Data folder' })).toBeVisible()
  await expect(groupRow(page, 'Data')).toHaveAttribute('aria-expanded', 'true')
  await expect(groupRow(page, 'General')).toHaveAttribute('aria-expanded', 'false')
  await expect(pageEntry(page, 'Appearance')).toHaveCount(0)

  await groupRow(page, 'Data').click()
  await expect(groupRow(page, 'Data')).toHaveAttribute('aria-expanded', 'false')
  await expect(pageEntry(page, 'Storage')).toHaveCount(0)
  await expect(dialogOf(page).getByRole('heading', { name: 'Data folder' })).toBeVisible()

  await groupRow(page, 'Data').click()
  await pageEntry(page, 'Logs').click()
  await groupRow(page, 'Data').click()
  await groupRow(page, 'Data').click()
  await expect(pageEntry(page, 'Logs')).toHaveAttribute('aria-current', 'page')
  await expect(groupRow(page, 'Integrations').locator('.nav-chevron')).toBeVisible()
})

test('a child page sits indented under its group, at the small control height', async ({
  page
}) => {
  await openSettings(page)
  const group = await boundsOf(groupRow(page, 'General').locator('.nav-label'))
  const child = await boundsOf(pageEntry(page, 'Behaviour').locator('.nav-label'))
  const childBox = await boundsOf(pageEntry(page, 'Behaviour'))
  expect(Math.round(child.x - group.x)).toBe(22)
  expect(Math.round(childBox.height)).toBe(26)
})

const CONTENT: readonly (readonly [string, (dialog: Locator) => Locator])[] = [
  ['Appearance', (dialog): Locator => dialog.getByRole('button', { name: 'Use the Light theme' })],
  ['Behaviour', (dialog): Locator => dialog.getByText('Show tags on sidebar rows')],
  ['Tours', (dialog): Locator => dialog.getByRole('heading', { name: 'Tours', exact: true })],
  ['Shortcuts', (dialog): Locator => dialog.getByRole('heading', { name: 'Quick look-up' })],
  [
    'Languages',
    (dialog): Locator => dialog.getByRole('heading', { name: 'Languages', exact: true })
  ],
  [
    'Claude',
    (dialog): Locator => dialog.getByRole('checkbox', { name: 'Enable Claude MCP connection' })
  ],
  ['Terminal', (dialog): Locator => dialog.locator('.cli-list')],
  ['Email', (dialog): Locator => dialog.locator('.email-settings')],
  ['Storage', (dialog): Locator => dialog.getByRole('heading', { name: 'Data folder' })],
  ['Limits', (dialog): Locator => dialog.getByText('Max Spreadsheet (.xlsx) file (MB)')],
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
  await expect(dialog.getByText(/^Maximize tool & snippet windows/)).toBeVisible()
})

test("Fun's switch lives in Appearance and the Fun page is gone", async ({ page }) => {
  const dialog = await openSettingsPage(page, 'Appearance')
  const toggle = dialog.locator('.setting-toggle', { hasText: 'Rotate the app theme daily' })
  await expect(toggle).toBeVisible()
  await expect(dialog.getByText(/When off, Diff Bro uses the theme you picked/)).toBeVisible()
  await toggle.locator('input').check()
  await expect(toggle.locator('input')).toBeChecked()

  for (const group of ['General', 'Integrations', 'Data']) {
    if ((await groupRow(page, group).getAttribute('aria-expanded')) !== 'true') {
      await groupRow(page, group).click()
    }
    await expect(dialog.getByRole('button', { name: 'Fun', exact: true })).toHaveCount(0)
  }
})

test('Desktop is a General page on Windows only', async ({ page }) => {
  await openSettings(page)
  await expect(pageEntry(page, 'Shortcuts')).toBeVisible()
  await expect(pageEntry(page, 'Desktop')).toHaveCount(process.platform === 'win32' ? 1 : 0)
})

test('the Terminal command lands on Terminal with Integrations open', async ({ page }) => {
  await openMenu(page, 'Help', 'Terminal Commands & Setup')
  await expect(dialogOf(page)).toBeVisible()
  await expect(pageEntry(page, 'Terminal')).toHaveAttribute('aria-current', 'page')
  await expect(groupRow(page, 'Integrations')).toHaveAttribute('aria-expanded', 'true')
  await expect(groupRow(page, 'General')).toHaveAttribute('aria-expanded', 'false')
  await expect(dialogOf(page).locator('.cli-list')).toBeVisible()
})
