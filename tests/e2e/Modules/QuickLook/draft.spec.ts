import type { ElectronApplication, Page } from '@playwright/test'
import { enterPasteMode, expect, skipUnlessWindowsMayShow, test } from '../../Support/fixtures.ts'

skipUnlessWindowsMayShow('summons Quick Look')

// Neither the chord nor Escape drops an unsaved draft, and one that outlives a summons says so.

interface Bounds {
  readonly x: number
  readonly y: number
  readonly width: number
  readonly height: number
}

interface LauncherWindow {
  readonly bounds: Bounds
  readonly isVisible: boolean
}

const launcherWindow = (app: ElectronApplication): Promise<LauncherWindow | null> =>
  app.evaluate(({ BrowserWindow }) => {
    const shown = BrowserWindow.getAllWindows().find((candidate) =>
      candidate.webContents.getURL().includes('quicklook')
    )
    return shown ? { bounds: shown.getBounds(), isVisible: shown.isVisible() } : null
  })

async function boundsOf(app: ElectronApplication): Promise<Bounds> {
  const shown = await launcherWindow(app)
  if (!shown) throw new Error('no launcher window')
  return shown.bounds
}

const isVisible = async (app: ElectronApplication): Promise<boolean> =>
  (await launcherWindow(app))?.isVisible === true
const toggle = (page: Page): Promise<unknown> => page.evaluate(() => window.api.quickLookToggle())

async function summon(app: ElectronApplication, page: Page): Promise<Page> {
  const [launcher] = await Promise.all([app.waitForEvent('window'), toggle(page)])
  await launcher.waitForLoadState('domcontentloaded')
  await expect(launcher.locator('.ql-input')).toBeVisible()
  return launcher
}

const iconPaths = (target: Page, selector: string): Promise<(string | null)[]> =>
  target
    .locator(`${selector} svg.app-icon path`)
    .evaluateAll((paths) => paths.map((path) => path.getAttribute('d')))

test('the compose view’s Save is the app’s Save: the same icon and word', async ({ app, page }) => {
  await enterPasteMode(page)
  await page.getByPlaceholder('Paste or type the original text').fill('before')
  await page.getByPlaceholder('Paste or type the changed text').fill('after')
  await page.getByRole('button', { name: 'Compare', exact: true }).click()
  await expect(page.locator('.toolbar [data-action="save"]')).toHaveText('Save')
  const appSave = await iconPaths(page, '.toolbar [data-action="save"]')
  expect(appSave.length).toBeGreaterThan(0)
  const launcher = await summon(app, page)
  await launcher.locator('.ql-add').click()
  const save = launcher.locator('.ql-compose-head .btn-primary')
  await expect(save).toHaveText('Save')
  expect(await iconPaths(launcher, '.ql-compose-head .btn-primary')).toEqual(appSave)
})

test('composing grows the card down from where the field sat, and keeps it whole', async ({
  app,
  page
}) => {
  const launcher = await summon(app, page)
  const cardTop = (): Promise<number> =>
    launcher.locator('.ql').evaluate((card) => card.getBoundingClientRect().top)
  const resting = await boundsOf(app)
  const restingTop = await cardTop()

  await launcher.locator('.ql-add').click()
  await expect(launcher.locator('.ql-compose')).toBeVisible()
  await launcher.locator('.ql-compose-text').fill('line one\nline two')
  const composing = await boundsOf(app)
  expect(composing.y).toBe(resting.y)
  expect(await cardTop()).toBe(restingTop)

  await launcher.locator('.ql-compose-back').click()
  await expect(launcher.locator('.ql-compose-ask')).toHaveText('Discard draft?')
  await launcher.locator('.ql-compose-discard').click()
  await expect(launcher.locator('.ql-compose')).toBeHidden()
  expect(await boundsOf(app)).toEqual(composing)
})

test('a draft that outlives a summons comes back marked', async ({ app, page }) => {
  const launcher = await summon(app, page)
  await launcher.locator('.ql-add').click()
  await launcher.locator('.ql-compose-text').fill('kept')
  await expect(launcher.locator('.ql-compose-draft')).toHaveCount(0)

  await toggle(page)
  await expect.poll(() => isVisible(app), { timeout: 4000 }).toBe(false)
  await toggle(page)
  await expect.poll(() => isVisible(app), { timeout: 4000 }).toBe(true)

  await expect(launcher.locator('.ql-compose-draft')).toHaveText('Draft')
})

test('a re-summon keeps an unsaved draft', async ({ app, page }) => {
  const launcher = await summon(app, page)
  await launcher.locator('.ql-add').click()
  await launcher.locator('.ql-compose-text').fill('line one\nline two\nline three')
  const composing = await boundsOf(app)

  await toggle(page)
  await expect.poll(() => isVisible(app), { timeout: 4000 }).toBe(false)
  await toggle(page)
  await expect.poll(() => isVisible(app), { timeout: 4000 }).toBe(true)

  await expect(launcher.locator('.ql-compose')).toBeVisible()
  await expect(launcher.locator('.ql-compose-text')).toHaveValue('line one\nline two\nline three')
  expect(await boundsOf(app)).toEqual(composing)
})

test('Escape from the sheet closes the launcher and keeps the draft', async ({ app, page }) => {
  const launcher = await summon(app, page)
  await launcher.locator('.ql-add').click()
  await launcher.locator('.ql-compose-text').fill('half written')

  await launcher.keyboard.press('Escape')
  await expect.poll(() => isVisible(app), { timeout: 4000 }).toBe(false)
  await toggle(page)
  await expect.poll(() => isVisible(app), { timeout: 4000 }).toBe(true)

  await expect(launcher.locator('.ql-compose-text')).toHaveValue('half written')
})

// With nothing at stake a summon is a fresh start, or a stale query outlives its search.
test('a summon with nothing typed into it still starts clean', async ({ app, page }) => {
  const launcher = await summon(app, page)
  await launcher.locator('.ql-input').fill('mermaid')
  await launcher.locator('.ql-add').click()
  await expect(launcher.locator('.ql-compose')).toBeVisible()

  await toggle(page)
  await expect.poll(() => isVisible(app), { timeout: 4000 }).toBe(false)
  await toggle(page)

  await expect(launcher.locator('.ql-compose')).toBeHidden()
  await expect(launcher.locator('.ql-input')).toHaveValue('')
})

test('the ← key leaves an untouched sheet for the list', async ({ app, page }) => {
  const launcher = await summon(app, page)
  await launcher.locator('.ql-add').click()
  await expect(launcher.locator('.ql-compose-text')).toBeFocused()
  await launcher.keyboard.press('ArrowLeft')
  await expect(launcher.locator('.ql-compose')).toBeHidden()
  await expect(launcher.locator('.ql-input')).toBeFocused()
})

test('the ← key never leaves a sheet with unsaved work', async ({ app, page }) => {
  const launcher = await summon(app, page)
  await launcher.locator('.ql-add').click()
  await launcher.locator('.ql-compose-text').fill('half a thought')
  await launcher.locator('.ql-compose-text').press('Home')
  await launcher.keyboard.press('ArrowLeft')
  await expect(launcher.locator('.ql-compose-text')).toHaveValue('half a thought')
})
