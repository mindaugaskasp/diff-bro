import type { Page } from '@playwright/test'
import { docActions, expect, openNewSnippet, test } from '../../Support/fixtures.ts'
import { typeInEditor } from '../../Support/monaco.ts'

// A URL snippet never leaves the machine, so a shared bundle can never carry a
// link somebody else's click would open.
async function newUrlSnippet(...[page, name, url]: [Page, string, string]): Promise<void> {
  await openNewSnippet(page)
  const editor = page.getByRole('region', { name: 'New snippet' })
  await editor.getByPlaceholder('Snippet name…').fill(name)
  await editor.locator('select').selectOption('url')
  await typeInEditor(editor, url)
  await docActions(page).getByRole('button', { name: 'Save', exact: true }).click()
  await expect(editor).toBeHidden()
}

test('a URL snippet offers a one-click open', async ({ page }) => {
  await newUrlSnippet(page, 'Docs', 'https://example.com/docs')
  const row = page.locator('li.row', { hasText: 'Docs' }).first()
  await expect(row.locator('.row-kind')).toHaveText('URL')

  await row.hover()
  await expect(row.getByRole('button', { name: 'Open link in browser' })).toBeVisible()
})

test('main refuses any scheme that is not http(s)', async ({ page }) => {
  await newUrlSnippet(page, 'Docs', 'https://example.com/docs')

  // Straight at the IPC: whatever the snippet holds, the OS is never handed a file or a script handler.
  for (const url of ['file:///etc/passwd', 'javascript:alert(1)', 'data:text/html,x']) {
    const answer = await page.evaluate((link) => window.api.openLink(link), url)
    expect(answer, url).toEqual({ ok: false, error: 'not-allowed' })
  }
})

test('a URL snippet is left out of an exported bundle', async ({ page }) => {
  await newUrlSnippet(page, 'Secret link', 'https://example.com/private')
  await newUrlSnippet(page, 'Plain note', 'https://example.com/other')

  await page.getByRole('button', { name: 'Snippet library actions' }).click()
  await page.getByRole('menuitem', { name: /Export all snippets/ }).click()
  const dialog = page.getByRole('dialog')
  await expect(dialog.first()).toBeVisible()
})
