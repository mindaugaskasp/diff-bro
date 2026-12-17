import type { ElectronApplication, Locator, Page } from '@playwright/test'
import {
  expect,
  openSettingsPage,
  saveSettings,
  skipUnlessWindowsMayShow,
  test
} from '../../Support/fixtures.ts'
import { clipboardText } from '../../Support/clipboard.ts'

skipUnlessWindowsMayShow('summons Quick Look')

// Start compact is on by default: a summons shows the field alone, typing grows
// the card to fit, emptying the field puts it back, and the shelf is a key or a
// click away. Off, the card is whole on every summons.

async function summon(app: ElectronApplication, page: Page): Promise<Page> {
  const [launcher] = await Promise.all([
    app.waitForEvent('window'),
    page.evaluate(() => window.api.quickLookToggle())
  ])
  await launcher.waitForLoadState('domcontentloaded')
  await expect(launcher.locator('.ql-input')).toBeVisible()
  return launcher
}

const cardHeight = (launcher: Page): Promise<number> =>
  launcher.locator('.ql').evaluate((card) => card.getBoundingClientRect().height)
const cardOf = (launcher: Page): Locator => launcher.locator('.ql')

const isLauncherShown = (app: ElectronApplication): Promise<boolean> =>
  app.evaluate(({ BrowserWindow }) =>
    BrowserWindow.getAllWindows().some(
      (shown) => shown.webContents.getURL().includes('quicklook') && shown.isVisible()
    )
  )

test('a summons shows the field alone, with no results and no footer', async ({ app, page }) => {
  const launcher = await summon(app, page)
  await expect(cardOf(launcher)).toHaveAttribute('data-size', 'bare')
  await expect(launcher.locator('.ql-results')).toHaveCount(0)
  await expect(launcher.locator('.ql-foot')).toHaveCount(0)
  await expect(launcher.locator('.ql-shelf')).toHaveAttribute('aria-expanded', 'false')
})

test('typing grows the card to fit, never shrinks it, and emptying the field collapses it', async ({
  app,
  page
}) => {
  const launcher = await summon(app, page)
  const bare = await cardHeight(launcher)
  await launcher.locator('.ql-input').fill('e')
  await expect(cardOf(launcher)).toHaveAttribute('data-size', 'fit')
  await expect.poll(() => cardHeight(launcher)).toBeGreaterThan(bare)
  const grown = await cardHeight(launcher)

  await launcher.locator('.ql-input').fill('zzqq-nothing')
  await expect(launcher.locator('.ql-foot-crumb')).toHaveText('No match')
  expect(await cardHeight(launcher)).toBe(grown)

  await launcher.locator('.ql-input').fill('')
  await expect(cardOf(launcher)).toHaveAttribute('data-size', 'bare')
  await expect.poll(() => cardHeight(launcher)).toBe(bare)
})

test('the down arrow and the chevron bring out the shelf, and the chevron puts it away', async ({
  app,
  page
}) => {
  const launcher = await summon(app, page)
  await launcher.locator('.ql-input').press('ArrowDown')
  await expect(cardOf(launcher)).toHaveAttribute('data-size', 'full')
  await expect(launcher.locator('.ql-res.section', { hasText: 'Tools' })).toBeVisible()

  await launcher.locator('.ql-shelf').click()
  await expect(cardOf(launcher)).toHaveAttribute('data-size', 'bare')
  await launcher.locator('.ql-shelf').click()
  await expect(cardOf(launcher)).toHaveAttribute('data-size', 'full')
})

test('Cmd/Ctrl+Enter copies a tool result and closes; Cmd/Ctrl+S keeps it as a snippet', async ({
  app,
  page
}) => {
  const launcher = await summon(app, page)
  await launcher.locator('.ql-input').fill('url')
  await launcher.keyboard.press('Enter')
  await expect(launcher.locator('.qc-name')).toHaveText('URL')
  await expect(launcher.locator('.ql-foot-hint')).toHaveText([/Copy and close/, /Save as snippet/])
  await launcher.locator('.qc textarea').first().fill('a b')

  await launcher.keyboard.press('Control+s')
  await expect(launcher.locator('.ql-compose')).toBeVisible()
  await expect(launcher.locator('.ql-compose-text')).toHaveValue('a%20b')
  await launcher.locator('.ql-compose-back').click()

  await launcher.locator('.ql-input').fill('url')
  await launcher.keyboard.press('Enter')
  await launcher.keyboard.press('Control+Enter')
  await expect.poll(() => clipboardText(app)).toBe('a%20b')
  await expect.poll(() => isLauncherShown(app)).toBe(false)
})

test('with Start compact off, every summons shows the whole card', async ({ app, page }) => {
  const dialog = await openSettingsPage(page, 'Quick look-up')
  await dialog.getByRole('checkbox', { name: 'Start compact' }).uncheck()
  await saveSettings(page)

  const launcher = await summon(app, page)
  await expect(cardOf(launcher)).toHaveAttribute('data-size', 'full')
  await expect(launcher.locator('.ql-shelf')).toHaveCount(0)
  await expect(launcher.locator('.ql-res').first()).toBeVisible()
})
