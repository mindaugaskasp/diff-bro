import type { Locator, Page } from '@playwright/test'
import { enterPasteMode, expect, test } from '../../../Support/fixtures.ts'
import { boxOf } from '../../../Support/boxOf.ts'

// The app draws its own tooltips (data-tip): a frameless Electron window often
// never draws a native `title`, and only a real launch shows the bubble appear.

async function compare(page: Page): Promise<void> {
  await enterPasteMode(page)
  await page.getByPlaceholder('Paste or type the original text').fill('alpha\nbravo')
  await page.getByPlaceholder('Paste or type the changed text').fill('alpha\nBRAVO')
  await page.getByRole('button', { name: 'Compare', exact: true }).click()
  await expect(page.locator('.diff-container')).toBeVisible()
}

test('no interactive control is left with an undrawn native title', async ({ page }) => {
  await compare(page)
  const stragglers = await page.evaluate(() =>
    [...document.querySelectorAll('button[title], label[title]')].map(
      (element) =>
        `${element.tagName.toLowerCase()}.${element.className} — ${element.getAttribute('title') ?? ''}`
    )
  )
  expect(stragglers).toEqual([])
})

test('icon-only controls carry both a tooltip and an accessible name', async ({ page }) => {
  await compare(page)
  const nameless = await page.evaluate(() =>
    [...document.querySelectorAll('button')]
      .filter((element) => element.offsetParent !== null)
      .filter((element) => !element.textContent.trim())
      .filter((element) => !element.getAttribute('aria-label') && !element.getAttribute('data-tip'))
      .map((element) => `${element.tagName.toLowerCase()}.${element.className}`)
  )
  expect(nameless).toEqual([])
})

// The OS hid a native tip on click and wrapped long text; the app's own has to do both.
async function savedDiffRow(page: Page): Promise<Locator> {
  await enterPasteMode(page)
  await page.getByPlaceholder('Paste or type the original text').fill('one\ntwo')
  await page.getByPlaceholder('Paste or type the changed text').fill('one\nTWO')
  await page.getByRole('button', { name: 'Compare', exact: true }).click()
  await page.getByRole('button', { name: 'Save', exact: true }).click()
  const dialog = page.getByRole('dialog', { name: 'Save diff' })
  await dialog.getByLabel('Name', { exact: true }).fill('Sidebar tip diff')
  await dialog.getByRole('button', { name: 'Save', exact: true }).click()
  const row = page.locator('li.diff', { hasText: 'Sidebar tip diff' })
  await expect(row).toBeVisible()
  return row
}

test('clicking a sidebar row dismisses its tooltip instead of leaving it stuck', async ({
  page
}) => {
  const row = await savedDiffRow(page)
  const bubble = page.locator('.tip-bubble')

  await row.locator('.stack').hover()
  await expect(bubble).toBeVisible()

  await row.locator('.stack').click()
  await expect(bubble).toHaveCount(0)
})

test('a long tooltip stays inside the window', async ({ page }) => {
  const row = await savedDiffRow(page)
  await row.locator('.stack').hover()
  const bubble = page.locator('.tip-bubble')
  await expect(bubble).toBeVisible()

  // The longest tip in the app: the name and the data directory.
  const box = await boxOf(bubble)
  const width = await page.evaluate(() => window.innerWidth)
  expect(box.x).toBeGreaterThanOrEqual(0)
  expect(box.x + box.width).toBeLessThanOrEqual(width)
})

test('a tooltip at the right edge keeps its line and moves left', async ({ page }) => {
  await compare(page)
  await page.locator('.toolbar [data-action="save"]').hover()
  const bubble = page.locator('.tip-bubble')
  await expect(bubble).toBeVisible()
  const fontSize = await bubble.evaluate((shown) => parseFloat(getComputedStyle(shown).fontSize))
  const box = await boxOf(bubble)
  expect(box.height).toBeLessThan(fontSize * 2.5)
  expect(box.x + box.width).toBeLessThanOrEqual(await page.evaluate(() => innerWidth))
})
