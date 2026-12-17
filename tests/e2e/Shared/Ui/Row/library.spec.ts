import type { Locator, Page } from '@playwright/test'
import {
  docActions,
  enterPasteMode,
  expect,
  openNewSnippet,
  showPanel,
  test
} from '../../../Support/fixtures.ts'
import { boxOf } from '../../../Support/boxOf.ts'
import { typeInEditor } from '../../../Support/monaco.ts'

// #276: a row is recognised by its mark and its kind before its name is read.

async function seedSnippet(page: Page, name: string): Promise<void> {
  await openNewSnippet(page)
  const editor = page.getByRole('region', { name: 'New snippet' })
  await editor.getByPlaceholder('Snippet name…').fill(name)
  await typeInEditor(editor, 'seeded body')
  await docActions(page).getByRole('button', { name: 'Save', exact: true }).click()
  await expect(editor).toBeHidden()
}

async function seedDiff(page: Page, name: string): Promise<void> {
  await enterPasteMode(page)
  await page.getByPlaceholder('Paste or type the original text').fill(`before ${name}`)
  await page.getByPlaceholder('Paste or type the changed text').fill(`after ${name}`)
  await page.getByRole('button', { name: 'Compare', exact: true }).click()
  await page.getByRole('button', { name: 'Save', exact: true }).click()
  const dialog = page.getByRole('dialog', { name: 'Save diff' })
  await dialog.getByLabel('Name', { exact: true }).fill(name)
  await dialog.getByRole('button', { name: 'Save', exact: true }).click()
  await expect(page.locator('li.diff', { hasText: name })).toBeVisible()
}

const snippetRow = (page: Page, name: string): Locator =>
  page.locator('.snippets-section .row', { hasText: name }).first()

test('a snippet row leads with a type icon and names its kind', async ({ page }) => {
  await showPanel(page, 'snippets')
  const row = snippetRow(page, 'Example — Mermaid diagram')
  await expect(row.locator('.glyph-well[data-hue="snippet"] .app-icon')).toBeVisible()
  await expect(row.locator('.glyph-well')).toHaveText('')
  await expect(row.locator('.row-kind')).toHaveText('Diagram')
})

test('a snippet with no tags and no placeholders still has a second line', async ({ page }) => {
  await seedSnippet(page, 'Bare note')
  await showPanel(page, 'snippets')
  await expect(snippetRow(page, 'Bare note').locator('.row-kind')).toHaveText('Plain text')
})

test('a diff row carries the same mark in its own hue, and no Untagged filler', async ({
  page
}) => {
  await seedDiff(page, 'Bare diff')
  const row = page.locator('li.diff', { hasText: 'Bare diff' }).first()
  await expect(row.locator('.glyph-well[data-hue="diff"] .app-icon')).toBeVisible()
  await expect(row.locator('.row-kind')).toHaveText(/^Plain text( · \d+[hms] left)?$/)
  await expect(row).not.toContainText('Untagged')
})

const header = (page: Page, path: string): Locator =>
  page.locator(`.snippets-section .ts-head[data-path="${path}"]`)

test('an open tag header is quiet: no count, a chevron only when pointed at', async ({ page }) => {
  await showPanel(page, 'snippets')
  const head = header(page, 'example')
  await expect(head).toHaveAttribute('aria-expanded', 'true')
  await expect(head.locator('.ts-count')).toBeHidden()
  await expect(head.locator('.ts-chev')).toHaveCSS('opacity', '0')

  await head.hover()
  await expect(head.locator('.ts-chev')).toHaveCSS('opacity', '1')
})

test('a collapsed tag header always shows its count and chevron', async ({ page }) => {
  await showPanel(page, 'snippets')
  const head = header(page, 'example')
  await head.click()
  await expect(head).toHaveAttribute('aria-expanded', 'false')
  await page.mouse.move(0, 0)
  await expect(head.locator('.ts-count')).toBeVisible()
  await expect(head.locator('.ts-chev')).toHaveCSS('opacity', '1')
})

test('a header and the rows under it start on one left edge', async ({ page }) => {
  await showPanel(page, 'snippets')
  const edge = (await boxOf(page.locator('.saved'))).x
  const inset = async (locator: Locator): Promise<number> => (await boxOf(locator.first())).x - edge
  const rows = '.snippets-section .ts-head[data-path="example"] + .ts-rows > .row'
  expect(await inset(header(page, 'example').locator('.ts-dot'))).toBeCloseTo(18, 0)
  expect(await inset(page.locator(`${rows} .glyph-well`))).toBeCloseTo(18, 0)
})

test('Home draws the same type icon the sidebar row does', async ({ page }) => {
  await seedDiff(page, 'Home diff')
  await showPanel(page, 'home')
  const snippet = page.locator('.home-row', { hasText: 'Example — Mermaid diagram' }).first()
  await expect(snippet.locator('.glyph-well[data-hue="snippet"] .app-icon')).toBeVisible()
  await expect(snippet.locator('.glyph-well')).toHaveText('')

  const diff = page.locator('.home-row', { hasText: 'Home diff' }).first()
  await showPanel(page, 'diffs')
  const sidebarIcon = await page
    .locator('li.diff', { hasText: 'Home diff' })
    .locator('.glyph-well path')
    .first()
    .getAttribute('d')
  if (sidebarIcon === null) throw new Error('the sidebar row draws no icon path')
  await showPanel(page, 'home')
  await expect(diff.locator('.glyph-well[data-hue="diff"] path').first()).toHaveAttribute(
    'd',
    sidebarIcon
  )
})
