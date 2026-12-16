import type { ElectronApplication, Locator, Page } from '@playwright/test'
import { expect, skipUnlessWindowsMayShow, test } from '../../Support/fixtures.ts'

skipUnlessWindowsMayShow('summons Quick Look')

// Keyboard only: never `.ql-add`, and never Tab, which parks focus on a control and
// kills the arrow driver hanging off the search box's @keydown.
const EXAMPLE = 'Example — Mermaid diagram'

// The main window takes focus back as it settles, and the launcher hides on blur:
// the seeded snippet must be on screen before the summons.
async function summon(app: ElectronApplication, page: Page): Promise<Page> {
  await expect(page.getByText(EXAMPLE, { exact: true })).toBeVisible()
  const [launcher] = await Promise.all([
    app.waitForEvent('window'),
    page.evaluate(() => window.api.quickLookToggle())
  ])
  await launcher.waitForLoadState('domcontentloaded')
  await expect(launcher.locator('.ql-input')).toBeVisible()
  return launcher
}

const SQL = "SELECT order_id, status\nFROM orders\nWHERE status = 'stuck';"

test('Cmd+N opens compose with the query as the name, and saves', async ({ app, page }) => {
  const launcher = await summon(app, page)

  await launcher.locator('.ql-input').fill('deploy rollback')
  await launcher.keyboard.press('ControlOrMeta+n')

  await expect(launcher.locator('.ql-compose')).toBeVisible()
  await expect(launcher.locator('.ql-compose-name')).toHaveValue('deploy rollback')
  await expect(launcher.locator('.ql-compose-text')).toBeFocused()

  await launcher.keyboard.type(SQL)
  await launcher.keyboard.press('ControlOrMeta+s')
  await expect(launcher.locator('.ql-compose')).toBeHidden()

  // The create row stays offered beside a match, so a near-duplicate is one keystroke away.
  await launcher.locator('.ql-input').fill('Deploy rollback')
  const saved = launcher.locator('.ql-res:not(.ql-res-create)', { hasText: 'Deploy rollback' })
  await expect(saved).toHaveCount(1)
  await expect(launcher.locator('.ql-res-create')).toBeVisible()
})

// Stored as plaintext, the body carries no format tag and is never findable by "sql".
test('a saved snippet keeps the language its body was detected as', async ({ app, page }) => {
  const launcher = await summon(app, page)

  await launcher.locator('.ql-input').fill('stuck orders')
  await launcher.keyboard.press('ControlOrMeta+n')
  await launcher.keyboard.type(SQL)
  // `option:checked`: the select's textContent reads every option and passes whatever is picked.
  await expect(launcher.locator('.ql-compose-lang option:checked')).toHaveText(/SQL/)
  await launcher.keyboard.press('ControlOrMeta+s')

  await launcher.locator('.ql-input').fill('sql')
  await expect(launcher.locator('.ql-res', { hasText: 'Stuck orders' })).toBeVisible()
})

test('the create row appears for a query nothing matches, and Enter opens it', async ({
  app,
  page
}) => {
  const launcher = await summon(app, page)

  await expect(launcher.locator('.ql-res-create')).toHaveCount(0)
  await launcher.locator('.ql-input').fill('zzz nothing matches this')

  const create = launcher.locator('.ql-res-create')
  await expect(create).toBeVisible()
  await expect(create).toContainText('zzz nothing matches this')

  await launcher.keyboard.press('Enter')
  await expect(launcher.locator('.ql-compose')).toBeVisible()
  await expect(launcher.locator('.ql-compose-name')).toHaveValue('zzz nothing matches this')
})

interface TextLayer {
  readonly font: string
  readonly size: string
  readonly lh: string
  readonly ws: string
  readonly x: number
  readonly y: number
}

const textLayerOf = (layer: Locator): Promise<TextLayer> =>
  layer.evaluate((element) => {
    const style = getComputedStyle(element)
    const rect = element.getBoundingClientRect()
    return {
      font: style.fontFamily,
      size: style.fontSize,
      lh: style.lineHeight,
      ws: style.whiteSpace,
      x: Math.round(rect.x),
      y: Math.round(rect.y)
    }
  })

test('the compose body paints syntax roles as you type', async ({ app, page }) => {
  const launcher = await summon(app, page)

  await launcher.keyboard.press('ControlOrMeta+n')
  await launcher.keyboard.type(SQL)

  const keyword = launcher.locator('.ql-compose-hl .syn-keyword').first()
  await expect(keyword).toBeVisible()
  await expect(keyword).toHaveText('SELECT')

  // The two layers must stay registered, or the colour sits under the wrong characters.
  const [typed, painted] = await Promise.all([
    textLayerOf(launcher.locator('.ql-compose-text')),
    textLayerOf(launcher.locator('.ql-compose-hl'))
  ])
  expect(painted).toEqual(typed)
  expect(typed.font).toMatch(/mono/i)

  // A newline between the overlay's tags shifts every line with both boxes identical.
  const runs = await launcher
    .locator('.ql-compose-hl')
    .evaluate((overlay) => [...overlay.children].map((line) => line.textContent).join('\n'))
  expect(runs).toBe(SQL)
})

// An explicit choice is a decision, not a hint.
test('picking a language stops detection from overriding it', async ({ app, page }) => {
  const launcher = await summon(app, page)

  await launcher.keyboard.press('ControlOrMeta+n')
  await launcher.locator('.ql-compose-lang').selectOption('plaintext')
  await launcher.keyboard.type(SQL)

  await expect(launcher.locator('.ql-compose-lang')).toHaveValue('plaintext')
  await expect(launcher.locator('.ql-compose-hl .syn-keyword')).toHaveCount(0)
})

// The row carried only the resolved language, so an unmodified edit froze it as the stored one.
test('an unmodified inline edit does not rewrite the stored language', async ({ app, page }) => {
  const launcher = await summon(app, page)

  await launcher.keyboard.press('ControlOrMeta+n')
  await launcher.locator('.ql-compose-name').fill('orders probe')
  await launcher.locator('.ql-compose-text').fill(SQL)
  await expect(launcher.locator('.ql-compose-lang option:checked')).toHaveText(/SQL/)
  await launcher.keyboard.press('ControlOrMeta+s')

  await launcher.locator('.ql-input').fill('orders probe')
  await launcher.keyboard.press('Enter')
  await expect(launcher.locator('.ql-compose-name')).toHaveValue('Orders probe')

  await expect(launcher.locator('.ql-compose-lang')).toHaveValue('auto')
  await launcher.keyboard.press('ControlOrMeta+s')

  await launcher.locator('.ql-input').fill('orders probe')
  await launcher.keyboard.press('Enter')
  await expect(launcher.locator('.ql-compose-lang')).toHaveValue('auto')
})

test('Cmd/Ctrl+Enter in the sheet saves, then opens the snippet in the main window', async ({
  app,
  page
}) => {
  const launcher = await summon(app, page)
  await launcher.keyboard.press('ControlOrMeta+n')
  await launcher.locator('.ql-compose-name').fill('hand over')
  await launcher.locator('.ql-compose-text').fill('select 1')
  await launcher.keyboard.press('ControlOrMeta+Enter')

  await expect(page.locator('.diff-tabs .tab.active')).toContainText('Hand over')
})

// ArrowLeft is the native way to change a closed select on Windows and Linux.
test('changing the language with an arrow key does not discard the draft', async ({
  app,
  page
}) => {
  const launcher = await summon(app, page)

  await launcher.keyboard.press('ControlOrMeta+n')
  await launcher.locator('.ql-compose-text').fill('keep me')
  await launcher.locator('.ql-compose-lang').focus()
  await launcher.keyboard.press('ArrowLeft')

  await expect(launcher.locator('.ql-compose')).toBeVisible()
  await expect(launcher.locator('.ql-compose-text')).toHaveValue('keep me')
})

// The launcher is kept warm; what a summons deliberately keeps is draft.spec.ts.
test("a re-summon starts fresh, not on last time's search", async ({ app, page }) => {
  const launcher = await summon(app, page)

  await launcher.locator('.ql-input').fill('marker-query')
  await launcher.keyboard.press('ArrowDown')
  await expect(launcher.locator('.ql-res.sel')).toBeVisible()

  await page.evaluate(() => window.api.quickLookToggle())
  await page.evaluate(() => window.api.quickLookToggle())

  await expect(launcher.locator('.ql-input')).toBeVisible()
  await expect(launcher.locator('.ql-input')).toHaveValue('')
  await expect(launcher.locator('.ql')).toHaveAttribute('data-size', 'bare')
  await launcher.locator('.ql-input').press('ArrowDown')
  await expect(launcher.locator('.ql-res').first()).toHaveClass(/sel/)
})
