import type { Locator, Page } from '@playwright/test'
import { clickAppMenuItem, expect, showPanel, test } from '../../Support/fixtures.ts'

// One code-text zoom for every code editor: the snippet editor ignored it.
const fontPx = (locator: Locator): Promise<number> =>
  locator.evaluate((view) => parseFloat(getComputedStyle(view).fontSize))

async function openSnippet(page: Page): Promise<Locator> {
  await showPanel(page, 'snippets')
  await page.locator('li.row', { hasText: 'Example — Claude review' }).first().click()
  const lines = page.locator('.snippet-doc:visible .editor .view-lines').first()
  await expect(lines).toBeVisible()
  return lines
}

test('View ▸ Zoom scales the snippet editor, and Reset puts it back', async ({ app, page }) => {
  const lines = await openSnippet(page)
  const resting = await fontPx(lines)

  await clickAppMenuItem(app, 'Zoom In')
  await clickAppMenuItem(app, 'Zoom In')
  await expect.poll(() => fontPx(lines)).toBeGreaterThan(resting)

  await clickAppMenuItem(app, 'Reset Zoom')
  await expect.poll(() => fontPx(lines)).toBe(resting)
})

test('the zoom carries over between a comparison and a snippet', async ({ app, page }) => {
  await clickAppMenuItem(app, 'Zoom In')
  const lines = await openSnippet(page)
  const zoomed = await fontPx(lines)
  await clickAppMenuItem(app, 'Reset Zoom')
  await expect.poll(() => fontPx(lines)).toBeLessThan(zoomed)
})
