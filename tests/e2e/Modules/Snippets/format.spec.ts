import type { Locator, Page } from '@playwright/test'
import { docActions, expect, openNewSnippet, showPanel, test } from '../../Support/fixtures.ts'
import { insertInEditor } from '../../Support/monaco.ts'

// #286: Format was a menu item enabled only for a JSON, XML or SQL snippet.
const MINIFIED = '{"user":{"id":42,"roles":["admin","dev"]},"ok":true}'

async function savePlainTextSnippet(...[page, name, body]: [Page, string, string]): Promise<void> {
  await openNewSnippet(page)
  const editor = page.getByRole('region', { name: 'New snippet' })
  await editor.getByPlaceholder('Snippet name…').fill(name)
  await editor.locator('select.lang-select').selectOption('plaintext')
  await insertInEditor(editor, body)
  await docActions(page).getByRole('button', { name: 'Save', exact: true }).click()
  await expect(editor).toBeHidden()
  await showPanel(page, 'snippets')
  await page.locator('.snippets-section .row', { hasText: name }).first().click()
}

const status = (page: Page): Locator => page.locator('.editor-status')

test('a plain-text snippet holding JSON is formatted in place, and stays plain text', async ({
  page
}) => {
  await savePlainTextSnippet(page, 'API sample', MINIFIED)
  await docActions(page).getByRole('button', { name: 'Format as JSON', exact: true }).click()
  await expect(status(page)).toContainText('10 lines')
  await expect(page.locator('.snippet-doc:visible .view-lines')).toContainText('"roles": [')
  await expect(status(page)).toContainText('Plain text')
  await expect(docActions(page).getByRole('button', { name: 'Save', exact: true })).toBeEnabled()
})

test('content that is not the chosen type is left alone, with a notice', async ({ page }) => {
  await savePlainTextSnippet(page, 'API sample', MINIFIED)
  await docActions(page).getByRole('button', { name: 'Format as another type' }).click()
  await page.getByRole('menuitem', { name: 'XML', exact: true }).click()

  await expect(page.locator('.notice')).toContainText('Not valid XML')
  await expect(status(page)).toContainText('1 line ·')
})

test('a snippet in a language no formatter reads shows no Format control', async ({ page }) => {
  await openNewSnippet(page)
  const editor = page.getByRole('region', { name: 'New snippet' })
  await editor.locator('select.lang-select').selectOption('php')
  await expect(docActions(page).locator('.fmt-split')).toHaveCount(0)
  await editor.locator('select.lang-select').selectOption('sql')
  await expect(docActions(page).getByRole('button', { name: 'Format as SQL' })).toBeVisible()
})
