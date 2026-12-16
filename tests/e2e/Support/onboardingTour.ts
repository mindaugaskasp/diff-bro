import type { Locator, Page } from '@playwright/test'
import { expect } from './fixtures.ts'
import { boxOf } from './boxOf.ts'

export async function expectRinged(
  ...[page, target, ring]: [Page, Locator, Locator?]
): Promise<void> {
  const box = await boxOf(target)
  const around = await boxOf(ring ?? page.locator('.target-ring').first())
  expect(around.x).toBeLessThan(box.x)
  expect(around.y).toBeLessThan(box.y)
  expect(around.x + around.width).toBeGreaterThan(box.x + box.width)
  expect(around.y + around.height).toBeGreaterThan(box.y + box.height)
}

export async function finishCoreTour(page: Page): Promise<void> {
  await page
    .locator('.sample-offer .so-chip', { hasText: 'config-v1.json' })
    .dragTo(page.locator('.content'))
  await page.locator('[data-tour="save"]').click()
  const dialog = page.getByRole('dialog', { name: 'Save diff' })
  await dialog.getByRole('button', { name: 'Save', exact: true }).click()
  await expect(dialog).toHaveCount(0)
  await page.locator('.usb-top input[type="search"]').fill('conf')
  await expect(page.locator('.tour-done')).toContainText('That’s the core: compare, keep, find.')
}
