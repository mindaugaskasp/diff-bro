import {
  test,
  expect,
  openSettingsPage,
  saveSettings,
  skipUnlessWindowsMayShow
} from './fixtures.mjs'

skipUnlessWindowsMayShow('summons Quick Look')

// Start compact is on by default: a summons shows the field alone, typing grows
// the card to fit, emptying the field puts it back, and the shelf is a key or a
// click away. Off, the card is whole on every summons.

async function summon(app, page) {
  const [ql] = await Promise.all([
    app.waitForEvent('window'),
    page.evaluate(() => window.api.quickLookToggle())
  ])
  await ql.waitForLoadState('domcontentloaded')
  await expect(ql.locator('.ql-input')).toBeVisible()
  return ql
}

const cardHeight = (ql) => ql.locator('.ql').evaluate((el) => el.getBoundingClientRect().height)
const size = (ql) => ql.locator('.ql')

test('a summons shows the field alone, with no results and no footer', async ({ app, page }) => {
  const ql = await summon(app, page)
  await expect(size(ql)).toHaveAttribute('data-size', 'bare')
  await expect(ql.locator('.ql-results')).toHaveCount(0)
  await expect(ql.locator('.ql-foot')).toHaveCount(0)
  await expect(ql.locator('.ql-shelf')).toHaveAttribute('aria-expanded', 'false')
})

test('typing grows the card to fit, never shrinks it, and emptying the field collapses it', async ({
  app,
  page
}) => {
  const ql = await summon(app, page)
  const bare = await cardHeight(ql)
  await ql.locator('.ql-input').fill('e')
  await expect(size(ql)).toHaveAttribute('data-size', 'fit')
  await expect.poll(() => cardHeight(ql)).toBeGreaterThan(bare)
  const grown = await cardHeight(ql)

  await ql.locator('.ql-input').fill('zzqq-nothing')
  await expect(ql.locator('.ql-foot-crumb')).toHaveText('No match')
  expect(await cardHeight(ql)).toBe(grown)

  await ql.locator('.ql-input').fill('')
  await expect(size(ql)).toHaveAttribute('data-size', 'bare')
  await expect.poll(() => cardHeight(ql)).toBe(bare)
})

test('the down arrow and the chevron bring out the shelf, and the chevron puts it away', async ({
  app,
  page
}) => {
  const ql = await summon(app, page)
  await ql.locator('.ql-input').press('ArrowDown')
  await expect(size(ql)).toHaveAttribute('data-size', 'full')
  await expect(ql.locator('.ql-res.section', { hasText: 'Tools' })).toBeVisible()

  await ql.locator('.ql-shelf').click()
  await expect(size(ql)).toHaveAttribute('data-size', 'bare')
  await ql.locator('.ql-shelf').click()
  await expect(size(ql)).toHaveAttribute('data-size', 'full')
})

test('Cmd/Ctrl+Enter copies a tool result and closes; Cmd/Ctrl+S keeps it as a snippet', async ({
  app,
  page
}) => {
  const ql = await summon(app, page)
  await ql.locator('.ql-input').fill('url')
  await ql.keyboard.press('Enter')
  await expect(ql.locator('.qc-name')).toHaveText('URL')
  await expect(ql.locator('.ql-foot-hint')).toHaveText([/Copy and close/, /Save as snippet/])
  await ql.locator('.qc textarea').first().fill('a b')

  await ql.keyboard.press('Control+s')
  await expect(ql.locator('.ql-compose')).toBeVisible()
  await expect(ql.locator('.ql-compose-text')).toHaveValue('a%20b')
  await ql.locator('.ql-compose-back').click()

  await ql.locator('.ql-input').fill('url')
  await ql.keyboard.press('Enter')
  await ql.keyboard.press('Control+Enter')
  expect(await app.evaluate(({ clipboard }) => clipboard.readText())).toBe('a%20b')
  await expect
    .poll(() =>
      app.evaluate(({ BrowserWindow }) =>
        BrowserWindow.getAllWindows()
          .find((w) => w.webContents.getURL().includes('quicklook'))
          .isVisible()
      )
    )
    .toBe(false)
})

test('with Start compact off, every summons shows the whole card', async ({ app, page }) => {
  const dialog = await openSettingsPage(page, 'Shortcuts')
  await dialog.getByRole('checkbox', { name: 'Start compact' }).uncheck()
  await saveSettings(page)

  const ql = await summon(app, page)
  await expect(size(ql)).toHaveAttribute('data-size', 'full')
  await expect(ql.locator('.ql-shelf')).toHaveCount(0)
  await expect(ql.locator('.ql-res').first()).toBeVisible()
})
