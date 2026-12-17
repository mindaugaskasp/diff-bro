import { expect, openSettingsPage, showPanel, test } from '../../Support/fixtures.ts'
import { boxOf } from '../../Support/boxOf.ts'

test('Home search with no match says so, and Clear search brings the list back', async ({
  page
}) => {
  await showPanel(page, 'home')
  const box = page.locator('.usb-top input[type="search"]')
  await box.fill('zzzz-no-such-thing')
  const empty = page.locator('.home .no-matches')
  await expect(empty).toContainText('No matches')
  await expect(page.locator('.home .home-item')).toHaveCount(0)
  await empty.getByRole('button', { name: 'Clear search' }).click()
  await expect(box).toHaveValue('')
  await expect(page.locator('.home .home-item').first()).toBeVisible()
})

test('the delete confirm keeps a space between its sentences', async ({ page }) => {
  await showPanel(page, 'home')
  const entry = page.locator('.home .home-item', { hasText: 'Example' }).first()
  await entry.hover()
  await entry.getByRole('button', { name: /^Delete / }).click()
  const confirm = page.getByRole('dialog', { name: 'Delete snippet?' })
  await expect(confirm.locator('.dialog-note').first()).toContainText('”? This can’t be undone.')
})

test('Settings ▸ Storage lays out its backup row and hint like the rest', async ({ page }) => {
  const settings = await openSettingsPage(page, 'Storage')
  const row = settings.locator('.every')
  await expect(row).toBeVisible()
  const label = await boxOf(row.locator('span'))
  const select = await boxOf(row.locator('select'))
  expect(select.x).toBeGreaterThan(label.x + label.width - 1)

  const hint = settings.locator('.setting-note').first()
  const size = await hint.evaluate((element) => getComputedStyle(element).fontSize)
  expect(Number.parseFloat(size)).toBeLessThanOrEqual(12)
})

test('the Lines tool keeps room for its text without scrolling', async ({ page }) => {
  await showPanel(page, 'tools')
  await page.locator('.tt-tile', { hasText: 'Lines' }).click()
  const dialog = page.getByRole('dialog', { name: 'Lines' })
  const input = dialog.locator('.tln-in')
  await input.fill(Array.from({ length: 12 }, (_unused, i) => `line ${String(i)}`).join('\n'))

  expect((await boxOf(input)).height).toBeGreaterThanOrEqual(64)
  const output = dialog.locator('.tln-text')
  await output.scrollIntoViewIfNeeded()
  const lines = await output.evaluate(
    (element) => element.clientHeight / Number.parseFloat(getComputedStyle(element).lineHeight)
  )
  expect(lines).toBeGreaterThanOrEqual(3)
})
