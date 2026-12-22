import { boxOf } from '../../Support/boxOf.ts'
import type { Locator } from '@playwright/test'
import { enterPasteMode, expect, test } from '../../Support/fixtures.ts'

// Alignment is layout: jsdom has no boxes to measure.

test("paste mode's actions are Cancel then Compare, right-aligned under the Changed box", async ({
  page
}) => {
  await enterPasteMode(page)
  const row = page.locator('.paste .actions')
  const buttons = row.locator('button')
  await expect(buttons).toHaveText(['Cancel', 'Compare'])
  await expect(page.locator('.paste .btn-primary')).toHaveText(['Compare'])

  const changed = await boxOf(page.getByPlaceholder('Paste or type the changed text'))
  const cancel = await boxOf(buttons.first())
  const compare = await boxOf(buttons.last())
  const paneRight = changed.x + changed.width
  expect(Math.abs(compare.x + compare.width - paneRight)).toBeLessThanOrEqual(0.5)
  expect(cancel.x + cancel.width).toBeLessThanOrEqual(compare.x)
  expect(cancel.x).toBeGreaterThan(changed.x)
  expect(Math.abs(cancel.y - compare.y)).toBeLessThanOrEqual(0.5)
})

test("paste mode's boxes reach down to their actions, which sit at the pane's foot", async ({
  page
}) => {
  await enterPasteMode(page)
  const pane = await boxOf(page.locator('.paste'))
  const row = await boxOf(page.locator('.paste .actions'))
  const foot = pane.y + pane.height - (row.y + row.height)
  expect(foot).toBeGreaterThanOrEqual(8)
  expect(foot).toBeLessThanOrEqual(16)
})

test('Compare still compares and Cancel still leaves paste mode', async ({ page }) => {
  await enterPasteMode(page)
  await page.locator('.paste .actions').getByRole('button', { name: 'Cancel' }).click()
  await expect(page.locator('.paste')).toHaveCount(0)

  await enterPasteMode(page)
  await page.getByPlaceholder('Paste or type the original text').fill('alpha')
  await page.getByPlaceholder('Paste or type the changed text').fill('bravo')
  await page.locator('.paste .actions').getByRole('button', { name: 'Compare' }).click()
  await expect(page.locator('.paste')).toHaveCount(0)
  await expect(page.getByText('bravo').first()).toBeVisible()
})

const inkOf = (control: Locator): Promise<string> =>
  control.evaluate((shown) => getComputedStyle(shown).color)

test('Load file… is a plain small button in full ink, at the right of each pane head', async ({
  page
}) => {
  await enterPasteMode(page)
  const loads = page.locator('.paste .pane-head').getByRole('button', { name: 'Load file…' })
  await expect(loads).toHaveCount(2)
  await expect(page.locator('.paste .pane-head .link')).toHaveCount(0)
  const fullInk = await inkOf(page.getByPlaceholder('Paste or type the original text'))
  const cancel = page.locator('.paste .actions').getByRole('button', { name: 'Cancel' })
  await cancel.hover()
  await expect.poll(() => inkOf(cancel)).toBe(fullInk)
  for (const load of await loads.all()) {
    await expect(load).toHaveClass(/\bbtn\b.*\bbtn-sm\b/)
    expect(await inkOf(load)).toBe(fullInk)
    const head = await boxOf(load.locator('xpath=..'))
    const box = await boxOf(load)
    expect(Math.abs(box.x + box.width - (head.x + head.width))).toBeLessThanOrEqual(0.5)
    expect(box.height).toBe(26)
  }
})
