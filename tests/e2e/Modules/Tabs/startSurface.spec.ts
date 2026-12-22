import type { Locator, Page } from '@playwright/test'
import { expect, test } from '../../Support/fixtures.ts'

const strip = (page: Page): Locator => page.getByRole('tablist', { name: 'Open comparisons' })
const plus = (page: Page): Locator => page.getByRole('button', { name: 'New comparison' })

async function comparePasted(page: Page): Promise<void> {
  await page.locator('.start-surface').getByRole('button', { name: 'Paste mode' }).click()
  await page.getByPlaceholder('Paste or type the original text').fill('before')
  await page.getByPlaceholder('Paste or type the changed text').fill('after')
  await page.getByRole('button', { name: 'Compare', exact: true }).click()
}

test('a cold window opens on the start surface, with no tab drawn for it', async ({ page }) => {
  await expect(page.getByRole('heading', { name: 'What are you comparing?' })).toBeVisible()
  await expect(strip(page).getByRole('tab')).toHaveCount(0)
})

test('+ always opens a new Untitled tab on the start surface', async ({ page }) => {
  await comparePasted(page)
  await expect(strip(page).getByRole('tab')).toHaveCount(1)

  await plus(page).click()
  await expect(page.getByRole('heading', { name: 'What are you comparing?' })).toBeVisible()
  await expect(strip(page).getByRole('tab')).toHaveCount(2)
  await expect(strip(page).getByRole('tab', { selected: true })).toHaveText('Untitled')

  await plus(page).click()
  await expect(strip(page).getByRole('tab', { name: 'Untitled' })).toHaveCount(2)

  await strip(page).getByRole('tab').first().click()
  await expect(page.getByRole('heading', { name: 'What are you comparing?' })).toHaveCount(0)
})

test('New snippet opens a snippet tab in the main view', async ({ page }) => {
  await page.getByRole('button', { name: /New snippet/ }).click()
  await expect(page.getByRole('region', { name: 'New snippet' })).toBeVisible()
  await expect(strip(page).getByRole('tab')).toHaveCount(1)
})

test('the three starts are tiles: two in the diff hue, New snippet in the snippet hue', async ({
  page
}) => {
  const tiles = page.locator('.start-surface .tile')
  await expect(tiles).toHaveText(['Two files', 'Paste mode', 'New snippet'])
  const hues = await tiles.evaluateAll((found) =>
    found.map((tile) => tile.querySelector<HTMLElement>('.glyph-well')?.dataset['hue'])
  )
  expect(hues).toEqual(['diff', 'diff', 'snippet'])
  await expect(page.locator('.start-head .meta')).toHaveText('Drop files anywhere, or start here.')
})
