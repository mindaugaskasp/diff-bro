import { test, expect, showPanel, openNewSnippet, docActions } from './fixtures.mjs'

// #276: a row is recognised by its mark and its kind before its name is read.

async function seedSnippet(page, name) {
  await openNewSnippet(page)
  const editor = page.getByRole('region', { name: 'New snippet' })
  await editor.getByPlaceholder('Snippet name…').fill(name)
  await editor.locator('.editor').click()
  await page.keyboard.type('seeded body')
  await docActions(page).getByRole('button', { name: 'Save', exact: true }).click()
  await expect(editor).toBeHidden()
}

async function seedDiff(page, name) {
  await page.getByRole('button', { name: 'Paste mode' }).click()
  await page.getByPlaceholder('Paste or type the original text').fill(`before ${name}`)
  await page.getByPlaceholder('Paste or type the changed text').fill(`after ${name}`)
  await page.getByRole('button', { name: 'Compare', exact: true }).click()
  await page.getByRole('button', { name: 'Save', exact: true }).click()
  const dialog = page.getByRole('dialog', { name: 'Save diff' })
  await dialog.getByLabel('Name', { exact: true }).fill(name)
  await dialog.getByRole('button', { name: 'Save', exact: true }).click()
  await expect(page.locator('li.diff', { hasText: name })).toBeVisible()
}

const snippetRow = (page, name) => page.locator('.snippets-section .row', { hasText: name }).first()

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
  await expect(row.locator('.row-kind')).toHaveText('Plain text')
  await expect(row).not.toContainText('Untagged')
})
