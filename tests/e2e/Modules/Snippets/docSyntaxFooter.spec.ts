import type { Locator, Page } from '@playwright/test'
import {
  docActions,
  expect,
  markSecret,
  openNewSnippet,
  snippetMoreMenu,
  test
} from '../../Support/fixtures.ts'
import { insertInEditor } from '../../Support/monaco.ts'

async function newSnippet(...[page, name, body]: [Page, string, string]): Promise<Locator> {
  await openNewSnippet(page)
  const doc = page.getByRole('region', { name: 'New snippet' })
  await doc.getByPlaceholder('Snippet name…').fill(name)
  await insertInEditor(doc, body)
  return doc
}

const save = (page: Page): Promise<void> =>
  docActions(page).getByRole('button', { name: 'Save', exact: true }).click()

test('the document is a name and tags head over its text, with no Content band', async ({
  page
}) => {
  const doc = await newSnippet(page, 'Restart api', 'kubectl rollout restart deployment/api')
  await expect(doc.locator('.doc-head')).toBeVisible()
  await expect(doc.locator('.editor-header')).toHaveCount(0)
  await expect(doc.getByRole('checkbox', { name: /Secret/ })).toHaveCount(0)
  const field = doc.locator('.doc-name .ghost-field')
  expect(await field.evaluate((ghost) => getComputedStyle(ghost).borderTopColor)).toBe(
    'rgba(0, 0, 0, 0)'
  )
})

test('the footer picker changes the language, and Auto names what it found', async ({ page }) => {
  const doc = await newSnippet(page, 'Config', '{"replicas": 3}')
  const syntax = doc.locator('.editor-status').getByRole('combobox', { name: 'Syntax' })
  await expect(syntax.locator('option:checked')).toHaveText('Auto-detect · JSON')

  await syntax.selectOption('yaml')
  await expect(syntax).toHaveValue('yaml')
  await save(page)
  const saved = page.getByRole('region', { name: 'Snippet', exact: true })
  await expect(saved.locator('.editor-status').getByRole('combobox')).toHaveValue('yaml')
})

const format = (page: Page): Locator =>
  docActions(page).getByRole('button', { name: 'Format as JSON', exact: true })

test('Format is a button in the top bar, and no longer a ⋯ item', async ({ page }) => {
  const doc = await newSnippet(page, 'Config', '{"replicas":3}')
  await snippetMoreMenu(page).click()
  await expect(page.getByRole('menuitem', { name: 'Format' })).toHaveCount(0)
  await page.keyboard.press('Escape')

  await format(page).click()
  await expect(doc.locator('.view-lines')).toContainText('"replicas": 3')
})

test('Format on a saved snippet acts at once, and Cmd+Z undoes it', async ({ page }) => {
  await newSnippet(page, 'Config', '{"replicas":3}')
  await save(page)
  await format(page).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  const edit = page.getByRole('region', { name: 'Edit snippet' })
  await expect(edit.locator('.view-lines')).toContainText('"replicas": 3')
  await edit.locator('.editor .view-lines').click()
  await page.keyboard.press('ControlOrMeta+z')
  await expect(edit.locator('.view-lines')).toContainText('{"replicas":3}')
})

test('the gutter fits its digits', async ({ page }) => {
  const doc = await newSnippet(page, 'Restart api', 'kubectl rollout restart deployment/api')
  const margin = await doc.locator('.monaco-editor .margin').boundingBox()
  if (!margin) throw new Error('the gutter is off screen')
  expect(margin.width).toBeLessThanOrEqual(40)
})

test('Secret is set from the row menu, and masks the open document at once', async ({ page }) => {
  const doc = await newSnippet(page, 'Prod key', 'sk-live-0123')
  await save(page)
  const view = page.getByRole('region', { name: 'Snippet', exact: true })
  await expect(view.locator('.view-lines')).toContainText('sk-live-0123')

  await markSecret(page, 'Prod key')
  await expect(view.locator('.secret-mask')).toBeVisible()
  await expect(doc.locator('.view-lines')).toHaveCount(0)
  await expect(
    page.locator('.snippets-section .row', { hasText: 'Prod key' }).first().locator('.secret-mark')
  ).toBeVisible()

  await markSecret(page, 'Prod key', false)
  await expect(view.locator('.view-lines')).toContainText('sk-live-0123')
})
