import type { Page } from '@playwright/test'
import {
  docActions,
  editInPlace,
  expect,
  openNewSnippet,
  snippetDoc,
  test
} from '../../Support/fixtures.ts'
import { typeInEditor } from '../../Support/monaco.ts'

async function openSavedSnippet(page: Page, language: string): Promise<void> {
  await openNewSnippet(page)
  const doc = page.getByRole('region', { name: 'New snippet' })
  await doc.getByPlaceholder('Snippet name…').fill(`A ${language} note`)
  await page.locator('.snippet-doc:visible select.lang-select').selectOption(language)
  await doc.getByRole('button', { name: 'Plain', exact: true }).click()
  await typeInEditor(doc, 'Some text to format')
  await docActions(page).getByRole('button', { name: 'Save', exact: true }).click()
  await expect(page.getByRole('region', { name: 'Snippet', exact: true })).toBeVisible()
}

async function editorTop(page: Page): Promise<number> {
  const box = await snippetDoc(page).locator('.editor-area').boundingBox()
  if (!box) throw new Error('the snippet editor is off screen')
  return box.y
}

for (const language of ['markdown', 'jira']) {
  test(`a ${language} snippet keeps its place when editing starts`, async ({ page }) => {
    await openSavedSnippet(page, language)
    const toolbar = snippetDoc(page).getByRole('toolbar', { name: 'Formatting' })
    await expect(toolbar).toBeVisible()
    const before = await editorTop(page)
    await editInPlace(page)
    await expect.poll(() => editorTop(page)).toBe(before)
  })
}

test('the formatting buttons wait for editing', async ({ page }) => {
  await openSavedSnippet(page, 'markdown')
  const bold = snippetDoc(page)
    .getByRole('toolbar', { name: 'Formatting' })
    .getByRole('button')
    .first()
  await expect(bold).toBeDisabled()
  await editInPlace(page)
  await expect(bold).toBeEnabled()
})
