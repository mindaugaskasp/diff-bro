import { boxOf } from '../../Support/boxOf.ts'
import type { Locator, Page } from '@playwright/test'
import {
  docActions,
  enterPasteMode,
  expect,
  openNewSnippet,
  showPanel,
  test
} from '../../Support/fixtures.ts'
import { insertInEditor } from '../../Support/monaco.ts'

interface Saved {
  readonly name: string
  readonly sides: readonly [string, string]
  readonly tags: readonly string[]
}

async function saveDiff(page: Page, saved: Saved): Promise<void> {
  await page.getByRole('button', { name: 'New comparison', exact: true }).click()
  await enterPasteMode(page)
  await page.getByPlaceholder('Paste or type the original text').fill(saved.sides[0])
  await page.getByPlaceholder('Paste or type the changed text').fill(saved.sides[1])
  await page.getByRole('button', { name: 'Compare', exact: true }).click()
  await page.getByRole('button', { name: 'Save', exact: true }).click()
  const dialog = page.getByRole('dialog', { name: 'Save diff' })
  await dialog.getByLabel('Name', { exact: true }).fill(saved.name)
  for (const tag of saved.tags) {
    await dialog.getByPlaceholder('add a tag…').fill(tag)
    await dialog.getByPlaceholder('add a tag…').press('Enter')
  }
  await dialog.getByRole('button', { name: 'Save', exact: true }).click()
  await expect(dialog).toBeHidden()
}

async function pinSnippet(page: Page, name: string): Promise<void> {
  await openNewSnippet(page)
  const doc = page.getByRole('region', { name: 'New snippet' })
  await doc.getByPlaceholder('Snippet name…').fill(name)
  await insertInEditor(doc, 'select 1')
  await docActions(page).getByRole('button', { name: 'Save', exact: true }).click()
  await showPanel(page, 'snippets')
  const row = page.locator('.snippets-section .row', { hasText: name }).first()
  await row.hover()
  await row.locator('.star').click()
}

const homeRow = (page: Page, name: string): Locator =>
  page.locator('.home .home-row', { hasText: name })

const search = (page: Page): Locator => page.locator('.usb-top input[type="search"]')

test('Home search finds a row by its format and by a tag, not only by its name', async ({
  page
}) => {
  await saveDiff(page, { name: 'Config pair', sides: ['one', 'two'], tags: [] })
  await saveDiff(page, { name: 'Release notes', sides: ['before', 'after'], tags: ['json-schema'] })
  await showPanel(page, 'home')
  await expect(homeRow(page, 'Config pair')).toBeVisible()

  await search(page).fill('PLAIN text')
  await expect(homeRow(page, 'Config pair').locator('.row-kind')).toContainText('Plain text')
  await expect(page.locator('.home .home-row')).toHaveCount(2)

  await search(page).fill('JSON')
  await expect(homeRow(page, 'Release notes').locator('.tag-word')).toHaveText('json-schema')
  await expect(page.locator('.home .home-row')).toHaveCount(1)

  await search(page).fill('snippet')
  await expect(page.locator('.home .home-row').first()).toBeVisible()
  for (const kind of await page.locator('.home .home-row .row-kind').allTextContents())
    expect(kind).toMatch(/^Snippet · /)
})

test('a pinned snippet is one row under Pinned, its name whole, and not under Recent', async ({
  page
}) => {
  const name = 'Staging database config'
  await pinSnippet(page, name)
  await showPanel(page, 'home')

  await expect(homeRow(page, name)).toHaveCount(1)
  const pinned = page
    .locator('.home-block')
    .filter({ has: page.getByRole('heading', { name: 'Pinned', exact: true }) })
  await expect(pinned.locator('.home-row', { hasText: name })).toBeVisible()
  await expect(page.locator('.home .tile', { hasText: name })).toHaveCount(0)
  const isCut = await homeRow(page, name)
    .locator('.row-2-name')
    .evaluate((label) => label.scrollWidth > label.clientWidth)
  expect(isCut).toBe(false)
  await expect(homeRow(page, name).locator('.home-line .home-age')).toBeVisible()
})

test('pinned tools sit above the pinned rows', async ({ page }) => {
  const name = 'Deploy checklist'
  await pinSnippet(page, name)
  await showPanel(page, 'tools')
  const cell = page.locator('.tt-cell', { hasText: 'Base64' }).first()
  await cell.hover()
  await cell.locator('.tt-pin').click()
  await showPanel(page, 'home')

  const tile = await boxOf(page.locator('.home .home-pin .tile', { hasText: 'Base64' }))
  const row = await boxOf(homeRow(page, name))
  expect(tile.y + tile.height).toBeLessThanOrEqual(row.y)
})

test('a Home row opens the same menu as its panel row', async ({ page }) => {
  const name = 'Rollback steps'
  await pinSnippet(page, name)
  await saveDiff(page, { name: 'Menu pair', sides: ['one', 'two'], tags: [] })
  await showPanel(page, 'home')

  await homeRow(page, name).click({ button: 'right' })
  const menu = page.getByRole('menu')
  await expect(menu.getByRole('menuitem', { name: 'Export as File…' })).toBeVisible()
  await expect(menu.getByRole('menuitem', { name: 'Delete…' })).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(menu).toHaveCount(0)

  await homeRow(page, 'Menu pair').click({ button: 'right' })
  await expect(menu.getByRole('menuitem', { name: 'Export as Image…' })).toBeVisible()
  await page.keyboard.press('Escape')
})

test('# on Home lists the tags of diffs and snippets, and scopes Home to the one picked', async ({
  page
}) => {
  await saveDiff(page, { name: 'Tagged pair', sides: ['one', 'two'], tags: ['hometag'] })
  await saveDiff(page, { name: 'Other pair', sides: ['three', 'four'], tags: [] })
  await showPanel(page, 'home')
  await expect(homeRow(page, 'Other pair')).toBeVisible()

  await search(page).fill('#home')
  const offered = page.locator('.scope-list li', { hasText: 'hometag' })
  await expect(offered).toBeVisible()
  await offered.click()
  await expect(page.locator('.scope-chip')).toContainText('hometag')
  await expect(homeRow(page, 'Tagged pair')).toBeVisible()
  await expect(homeRow(page, 'Other pair')).toHaveCount(0)
})

interface MetaFit {
  readonly cut: string[]
  readonly shown: number
  readonly more: string
}

const metaFits = (page: Page, selector: string): Promise<MetaFit[]> =>
  page.locator(selector).evaluateAll((metas) =>
    metas.map((meta) => {
      const edge = meta.getBoundingClientRect().right + 0.5
      const parts = [...meta.querySelectorAll('.tag-word, .tw-more')]
      return {
        cut: parts
          .filter((part) => part.getBoundingClientRect().right > edge)
          .map((part) => part.textContent.trim()),
        shown: meta.querySelectorAll('.tag-word').length,
        more: meta.querySelector('.tw-more')?.textContent ?? ''
      }
    })
  )

test.describe('fresh install', () => {
  test.use({ isFreshInstall: true })

  test('no tag on a row is cut: on a fresh profile every one ends inside its line', async ({
    page
  }) => {
    for (const panel of ['home', 'snippets']) {
      await showPanel(page, panel)
      if (panel === 'home')
        await expect(page.locator('aside.saved .row-meta .tag-word').first()).toBeVisible()
      const fits = await metaFits(page, 'aside.saved .row-meta')
      expect(fits.flatMap((fit) => fit.cut)).toEqual([])
    }
  })
})

test('a tag that does not fit whole is counted instead of cut', async ({ page }) => {
  const tags = ['infrastructure-production', 'quarterly-release-train', 'needs-second-review']
  await saveDiff(page, { name: 'Long tags', sides: ['{\n  "a": 1\n}', '{\n  "a": 2\n}'], tags })
  await showPanel(page, 'home')
  const meta = homeRow(page, 'Long tags').locator('.row-meta')
  await expect(meta.locator('.tw-more')).toBeVisible()

  const [fit] = await metaFits(page, '.home .home-row:has-text("Long tags") .row-meta')
  if (fit === undefined) throw new Error('the row has no second line')
  expect(fit.cut).toEqual([])
  expect(fit.shown).toBeLessThan(tags.length)
  expect(fit.more).toBe(`+${String(tags.length - fit.shown)}`)
  await expect(meta.locator('.tw-more')).toHaveCSS(
    'color',
    await meta.evaluate((line) => getComputedStyle(line).color)
  )
})
