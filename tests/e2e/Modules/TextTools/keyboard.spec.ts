import type { ElectronApplication, Page } from '@playwright/test'
import { expect, showPanel, skipUnlessWindowsMayShow, test } from '../../Support/fixtures.ts'

test.beforeEach(async ({ page }) => {
  await showPanel(page, 'tools')
})

// The tool routine, keyboard only: what has focus when a panel opens, whether Tab
// can escape the dialog, and the launcher's arrow chain (list → section → panel → back).

const TOOLS = [
  ['base', 'Base64'],
  ['json', 'JSON'],
  ['xml', 'XML'],
  ['jwt', 'JWT'],
  ['epoch', 'Epoch'],
  ['url', 'URL'],
  ['lines', 'Lines'],
  ['uuid', 'UUID']
] as const

async function summon(app: ElectronApplication, page: Page): Promise<Page> {
  const [launcher] = await Promise.all([
    app.waitForEvent('window'),
    page.evaluate(() => window.api.quickLookToggle())
  ])
  await launcher.waitForLoadState('domcontentloaded')
  return launcher
}

test('every tool opens from the palette by typing, and Escape closes it', async ({ page }) => {
  for (const [query, name] of TOOLS) {
    await page.getByRole('button', { name: 'Search every tool' }).click()
    await expect(page.locator('.cp')).toBeVisible()
    await expect(page.locator('.cp-input')).toBeFocused()

    await page.keyboard.type(query)
    await page.keyboard.press('Enter')
    await expect(page.getByRole('dialog', { name })).toBeVisible()

    await page.keyboard.press('Escape')
    await expect(page.getByRole('dialog', { name })).toBeHidden()
  }
})

test('a tool panel opens with the caret in its first field', async ({ page }) => {
  await page.getByRole('button', { name: 'Search every tool' }).click()
  await page.keyboard.type('json')
  await page.keyboard.press('Enter')
  const dlg = page.getByRole('dialog', { name: 'JSON' })
  await expect(dlg).toBeVisible()

  await expect(dlg.getByLabel('JSON', { exact: true })).toBeFocused()
  await page.keyboard.type('{"a":1}')
  await expect(dlg.locator('.tjs-text')).toContainText('"a": 1')
})

test('Tab cycles inside the dialog and never escapes it', async ({ page }) => {
  await page.getByRole('button', { name: 'Search every tool' }).click()
  await page.keyboard.type('uuid')
  await page.keyboard.press('Enter')
  await expect(page.getByRole('dialog', { name: 'UUID' })).toBeVisible()

  for (let i = 0; i < 16; i++) {
    await page.keyboard.press('Tab')
    const isInside = await page.evaluate(() =>
      Boolean(document.activeElement?.closest('[role="dialog"]'))
    )
    expect(isInside, `focus left the dialog on Tab #${String(i + 1)}`).toBe(true)
  }
})

test('the launcher arrow chain reaches a tool, and the back button returns', async ({
  app,
  page
}) => {
  skipUnlessWindowsMayShow('summons Quick Look')
  const launcher = await summon(app, page)
  await expect(launcher.locator('.ql-input')).toBeVisible()

  // ↓ brings out the shelf, ↓ again to the collapsed Tools header, → to expand it.
  await launcher.keyboard.press('ArrowDown')
  const headerIndex = await launcher
    .locator('.ql-res')
    .evaluateAll((rows) =>
      rows.findIndex(
        (row) => row.classList.contains('section') && row.textContent.includes('Tools')
      )
    )
  for (let i = 0; i < headerIndex; i++) await launcher.keyboard.press('ArrowDown')
  await expect(launcher.locator('.ql-res.sel')).toContainText('Tools')
  await launcher.keyboard.press('ArrowRight')
  await expect(launcher.locator('.ql-res.sub').first()).toBeVisible()

  await launcher.keyboard.press('ArrowDown')
  await launcher.keyboard.press('ArrowRight')
  await expect(launcher.locator('.qc-name')).toBeVisible()
  await expect(launcher.locator('.qc-panel input, .qc-panel textarea').first()).toBeFocused()

  // From an empty field ← goes back, → returns, and so does the ← button.
  await launcher.keyboard.press('ArrowLeft')
  await expect(launcher.locator('.ql-input')).toBeFocused()
  await launcher.keyboard.press('ArrowRight')
  await expect(launcher.locator('.qc-name')).toBeVisible()
  await launcher.locator('.qc-back').click()
  await expect(launcher.locator('.ql-input')).toBeFocused()
  await launcher.keyboard.press('ArrowDown')
  await expect(launcher.locator('.ql-res.sel')).toBeVisible()
})

// ArrowDown in the first textarea was once swallowed for good, leaving the bottom
// of a panel taller than the launcher unreachable without a mouse.
test('a tall tool panel scrolls with the arrow keys in the launcher', async ({ app, page }) => {
  skipUnlessWindowsMayShow('summons Quick Look')
  const launcher = await summon(app, page)
  await launcher.locator('.ql-input').fill('Lines')
  await launcher.locator('.ql-input').press('ArrowRight')

  const panel = launcher.locator('.qc-panel')
  await expect(panel).toBeVisible()
  await expect(launcher.locator('.ql')).toHaveAttribute('data-size', 'full')
  // Shrunk once the panel has opened at full size, which a compact card fits the window to.
  await app.evaluate(({ BrowserWindow }) => {
    const quickLook = BrowserWindow.getAllWindows().find((shown) =>
      shown.webContents.getURL().includes('quicklook')
    )
    if (!quickLook) throw new Error('no Quick Look window')
    quickLook.setMinimumSize(320, 200)
    quickLook.setSize(760, 240)
  })
  await expect
    .poll(() => panel.evaluate((shown) => shown.scrollHeight > shown.clientHeight))
    .toBe(true)
  const room = await panel.evaluate((shown) => shown.scrollHeight - shown.clientHeight)
  expect(room, 'the panel should overflow the launcher window').toBeGreaterThan(0)

  for (let i = 0; i < 12; i++) await launcher.keyboard.press('ArrowDown')
  await expect.poll(() => panel.evaluate((shown) => shown.scrollTop)).toBeGreaterThan(0)

  const scrolled = await panel.evaluate((shown) => shown.scrollTop)
  await launcher.keyboard.press('PageUp')
  await expect.poll(() => panel.evaluate((shown) => shown.scrollTop)).toBeLessThan(scrolled)
  for (let i = 0; i < 4; i++) await launcher.keyboard.press('PageUp')
  await expect.poll(() => panel.evaluate((shown) => Math.round(shown.scrollTop))).toBe(0)
})
