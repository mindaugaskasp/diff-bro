import { test, expect, openNewSnippet, docActions, showPanel } from './fixtures.mjs'

// #286: Format used to hide in the ⋯ menu, enabled only for a JSON, XML or SQL
// snippet — so a plain-text note holding JSON could not be formatted at all.
const MINIFIED = '{"user":{"id":42,"roles":["admin","dev"]},"ok":true}'

async function savePlainTextSnippet(page, name, body) {
  await openNewSnippet(page)
  const editor = page.getByRole('region', { name: 'New snippet' })
  await editor.getByPlaceholder('Snippet name…').fill(name)
  await editor.locator('select.lang-select').selectOption('plaintext')
  await editor.locator('.editor').click()
  await page.keyboard.insertText(body)
  await docActions(page).getByRole('button', { name: 'Save', exact: true }).click()
  await expect(editor).toBeHidden()
  await showPanel(page, 'snippets')
  await page.locator('.snippets-section .row', { hasText: name }).first().click()
}

const status = (page) => page.locator('.editor-status')

test('a plain-text snippet holding JSON is formatted in place, and stays plain text', async ({
  page
}) => {
  await savePlainTextSnippet(page, 'API sample', MINIFIED)
  const type = docActions(page).getByRole('combobox', { name: 'Format as' })
  await expect(type).toHaveValue('json')

  await docActions(page).getByRole('button', { name: 'Format', exact: true }).click()
  await expect(status(page)).toContainText('10 lines')
  await expect(page.locator('.snippet-doc:visible .view-lines')).toContainText('"roles": [')
  await expect(status(page)).toContainText('Plain text')
  await expect(docActions(page).getByRole('button', { name: 'Save', exact: true })).toBeEnabled()
})

test('content that is not the chosen type is left alone, with a notice', async ({ page }) => {
  await savePlainTextSnippet(page, 'API sample', MINIFIED)
  await docActions(page).getByRole('combobox', { name: 'Format as' }).selectOption('xml')
  await docActions(page).getByRole('button', { name: 'Format', exact: true }).click()

  await expect(page.locator('.notice')).toContainText('Not valid XML')
  await expect(status(page)).toContainText('1 line ·')
})
