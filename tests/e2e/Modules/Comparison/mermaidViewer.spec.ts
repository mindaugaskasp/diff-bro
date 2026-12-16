import type { Locator, Page } from '@playwright/test'
import { expect, showPanel, test } from '../../Support/fixtures.ts'
import { boxOf } from '../../Support/boxOf.ts'

test.beforeEach(async ({ page }) => {
  await showPanel(page, 'snippets')
})

async function openViewer(page: Page): Promise<Locator> {
  const row = page.getByText('Example — Mermaid diagram', { exact: true })
  await expect(row).toBeVisible()
  await row.hover()
  await page.getByRole('button', { name: 'View diagram' }).click()
  const panel = page.locator('.viewer-backdrop .panel')
  await expect(panel).toBeVisible()
  return panel
}

// The viewer opens maximized; the resize and refill checks need room to grow into.
async function restoreWindowed(
  ...[page, panel, innerWidth]: [Page, Locator, number]
): Promise<void> {
  await page.getByRole('button', { name: 'Restore size' }).click()
  await expect.poll(async () => (await boxOf(panel)).width).toBeLessThan(innerWidth * 0.91)
}

test('the viewer opens filling the app, and refills after restore + fullscreen', async ({
  app,
  page
}) => {
  const panel = await openViewer(page)
  const innerWidth = await page.evaluate(() => window.innerWidth)
  // Maximized means the 92% every dialog stops at.
  const maxed = await boxOf(panel)
  const innerHeight = await page.evaluate(() => window.innerHeight)
  expect(maxed.width).toBeGreaterThanOrEqual(innerWidth * 0.9)
  expect(maxed.width).toBeLessThanOrEqual(innerWidth * 0.92 + 1)
  expect(maxed.height).toBeLessThanOrEqual(innerHeight * 0.92 + 1)
  await expect(page.getByRole('dialog', { name: 'Example — Mermaid diagram' })).toBeFocused()

  await restoreWindowed(page, panel, innerWidth)
  const windowed = await boxOf(panel)

  // Xvfb cannot truly fullscreen, so send the signal main sends on enter-full-screen.
  await app.evaluate(({ BrowserWindow }) => {
    BrowserWindow.getAllWindows()[0]?.webContents.send('window:fullscreen', true)
  })

  await expect.poll(async () => (await boxOf(panel)).width).toBeGreaterThan(windowed.width)
  expect((await boxOf(panel)).width).toBeGreaterThanOrEqual(innerWidth * 0.9)
})

test('the viewer resizes by dragging its SE corner, pinning the NW corner', async ({ page }) => {
  const panel = await openViewer(page)
  const innerWidth = await page.evaluate(() => window.innerWidth)
  await restoreWindowed(page, panel, innerWidth)
  const before = await boxOf(panel)

  const corner = await boxOf(page.locator('.resize-handle.se'))
  await page.mouse.move(corner.x + corner.width / 2, corner.y + corner.height / 2)
  await page.mouse.down()
  await page.mouse.move(corner.x + corner.width / 2 + 90, corner.y + corner.height / 2 + 70, {
    steps: 8
  })
  await page.mouse.up()

  const after = await boxOf(panel)
  expect(after.width).toBeGreaterThan(before.width + 60)
  expect(after.height).toBeGreaterThan(before.height + 50)
  expect(Math.abs(after.x - before.x)).toBeLessThan(3)
  expect(Math.abs(after.y - before.y)).toBeLessThan(3)
})
