import type { Locator, Page } from '@playwright/test'
import { boxOf } from './boxOf.ts'
import { expect } from './fixtures.ts'

export const changePlace = (page: Page): Locator => page.locator('.status-band .change-place')

// The sum of every count the band words: "2 changed", "1 added", "0 removed".
export async function countedChanges(page: Page): Promise<number> {
  const counts = await page.locator('.status-band').locator('.add, .chg, .del').allTextContents()
  return counts.reduce((sum, count) => sum + Number.parseInt(count, 10), 0)
}

// Measured, since a ring on a row scrolled away is no place to stand.
export async function expectInside(mark: Locator, scroller: Locator): Promise<void> {
  await expect(mark).toBeVisible()
  const [inner, outer] = [await boxOf(mark), await boxOf(scroller)]
  expect(inner.x).toBeGreaterThanOrEqual(outer.x)
  expect(inner.y).toBeGreaterThanOrEqual(outer.y)
  expect(inner.x + inner.width).toBeLessThanOrEqual(outer.x + outer.width)
  expect(inner.y + inner.height).toBeLessThanOrEqual(outer.y + outer.height)
}
