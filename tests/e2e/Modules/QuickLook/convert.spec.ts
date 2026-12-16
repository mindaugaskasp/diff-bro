import type { ElectronApplication, Page } from '@playwright/test'
import { expect, skipUnlessWindowsMayShow, test } from '../../Support/fixtures.ts'

skipUnlessWindowsMayShow('summons Quick Look')

// The flow runs entirely in the launcher, a second transparent window. Screenshots
// are unreliable on it; DOM assertions are not, since Playwright reads the page.
async function summon(app: ElectronApplication, page: Page): Promise<Page> {
  const [launcher] = await Promise.all([
    app.waitForEvent('window'),
    page.evaluate(() => window.api.quickLookToggle())
  ])
  await launcher.waitForLoadState('domcontentloaded')
  await expect(launcher.locator('.ql-input')).toBeVisible()
  return launcher
}

async function enterBase64(launcher: Page): Promise<void> {
  await launcher.locator('.ql-input').fill('base64')
  // hasText is a case-insensitive substring, so `Create snippet "base64"` would match too.
  await expect(launcher.locator('.ql-res:not(.ql-res-create)', { hasText: 'Base64' })).toBeVisible()
  await launcher.locator('.ql-input').press('ArrowRight')
  await expect(launcher.locator('.qc-name')).toHaveText('Base64')
}

test('→ enters the tool and its panel converts inline', async ({ app, page }) => {
  const launcher = await summon(app, page)
  await enterBase64(launcher)
  await launcher.getByLabel('Base64 input').fill('hello')
  await expect(launcher.locator('.tb-text')).toHaveText('aGVsbG8=')
})

const isLauncherVisible = (app: ElectronApplication): Promise<boolean> =>
  app.evaluate(({ BrowserWindow }) => {
    const shown = BrowserWindow.getAllWindows().find((candidate) =>
      candidate.webContents.getURL().includes('quicklook')
    )
    return shown ? shown.isVisible() : false
  })

// On body the keydown never reaches the panel's handler, so the caret must land in the field.
test('Escape closes the launcher from a tool with no click first', async ({ app, page }) => {
  const launcher = await summon(app, page)
  await enterBase64(launcher)
  await expect(launcher.getByLabel('Base64 input')).toBeFocused()
  await launcher.keyboard.press('Escape')
  await expect.poll(() => isLauncherVisible(app), { timeout: 6000 }).toBe(false)
})

test('the ← key returns from an empty field to the list, and → comes back', async ({
  app,
  page
}) => {
  const launcher = await summon(app, page)
  await enterBase64(launcher)
  await launcher.getByLabel('Base64 input').fill('')
  await launcher.keyboard.press('ArrowLeft')
  await expect(launcher.locator('.ql-input')).toBeFocused()
  await expect(launcher.locator('.qc-name')).toBeHidden()
  await launcher.locator('.ql-input').press('ArrowRight')
  await expect(launcher.locator('.qc-name')).toHaveText('Base64')
})

const caretOf = (field: Element): number | null =>
  field instanceof HTMLTextAreaElement || field instanceof HTMLInputElement
    ? field.selectionStart
    : null

test('the ← key moves the caret until it reaches the start, and the input survives', async ({
  app,
  page
}) => {
  const launcher = await summon(app, page)
  await enterBase64(launcher)
  const input = launcher.getByLabel('Base64 input')
  await input.fill('hi')
  await launcher.keyboard.press('ArrowLeft')
  await launcher.keyboard.press('ArrowLeft')
  await expect(launcher.locator('.qc-name')).toBeVisible()
  await expect.poll(() => input.evaluate(caretOf)).toBe(0)
  await launcher.keyboard.press('ArrowLeft')
  await expect(launcher.locator('.ql-input')).toBeFocused()
  await launcher.locator('.ql-input').press('ArrowRight')
  await expect(input).toHaveValue('hi')
})

// Tools sits after the snippets since #276, so the header is walked to.
async function selectToolsHeader(launcher: Page): Promise<void> {
  const header = launcher.locator('.ql-res.section.sel')
  for (let step = 0; step < 30 && (await header.count()) === 0; step++) {
    await launcher.keyboard.press('ArrowDown')
  }
  await expect(header).toContainText('Tools')
}

test('the ← key closes the Tools section back to its row', async ({ app, page }) => {
  const launcher = await summon(app, page)
  await selectToolsHeader(launcher)
  await launcher.locator('.ql-input').press('ArrowRight')
  await expect(launcher.locator('.ql-res.sel')).not.toContainText('Tools')
  await launcher.locator('.ql-input').press('ArrowLeft')
  await expect(launcher.locator('.ql-res.sel')).toContainText('Tools')
  await expect(launcher.locator('.ql-res', { hasText: 'Base64' })).toHaveCount(0)
})

test('the back button returns to the list and navigation resumes', async ({ app, page }) => {
  const launcher = await summon(app, page)
  await enterBase64(launcher)
  await launcher.locator('.qc-back').click()
  await expect(launcher.locator('.ql-input')).toBeFocused()
  await launcher.keyboard.press('ArrowDown')
  await expect(launcher.locator('.ql-res.sel')).toBeVisible()
})

test('a tool panel reports bad input instead of failing silently', async ({ app, page }) => {
  const launcher = await summon(app, page)
  await enterBase64(launcher)
  await launcher.locator('.seg-opt', { hasText: 'Decode' }).click()
  await launcher.getByLabel('Base64 input').fill('%%% not base64 %%%')
  await expect(launcher.locator('.tb-err')).toBeVisible()
})

// Leaving a panel used to destroy it, throwing away whatever had been typed.
test('a tool panel keeps its input when you leave and come back', async ({ app, page }) => {
  const launcher = await summon(app, page)
  await enterBase64(launcher)
  await launcher.getByLabel('Base64 input').fill('keep me')
  await expect(launcher.locator('.tb-text')).toHaveText('a2VlcCBtZQ==')

  await launcher.locator('.qc-back').click()
  await expect(launcher.locator('.ql-input')).toBeVisible()

  await enterBase64(launcher)
  await expect(launcher.getByLabel('Base64 input')).toHaveValue('keep me')
  await expect(launcher.locator('.tb-text')).toHaveText('a2VlcCBtZQ==')
})

// A panel that silently reset its mode would encode when asked to decode.
test('a tool panel keeps its mode and options too', async ({ app, page }) => {
  const launcher = await summon(app, page)
  await enterBase64(launcher)
  await launcher.locator('.seg-opt', { hasText: 'Decode' }).click()
  await launcher.getByLabel('Base64 input').fill('a2VlcCBtZQ==')
  await expect(launcher.locator('.tb-text')).toHaveText('keep me')

  await launcher.locator('.qc-back').click()
  await enterBase64(launcher)
  await expect(launcher.locator('.seg-opt.on')).toHaveText('Decode')
  await expect(launcher.locator('.tb-text')).toHaveText('keep me')
})
