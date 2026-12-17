import {
  closeSnippet,
  docActions,
  editInPlace,
  expect,
  openNewSnippet,
  test
} from '../../Support/fixtures.ts'
import { typeInEditor } from '../../Support/monaco.ts'

// Full snippet CRUD through the real vault: the unit tests cover the store, this the UI round-trip.
test('a snippet can be created, edited, and deleted', async ({ page }) => {
  await openNewSnippet(page)
  const editor = page.getByRole('region', { name: 'New snippet' })
  await expect(editor).toBeVisible()

  await editor.getByPlaceholder('Snippet name…').fill('My note')
  await typeInEditor(editor, 'remember to hydrate')
  await docActions(page).getByRole('button', { name: 'Save', exact: true }).click()

  await expect(editor).toBeHidden()
  await expect(page.getByRole('region', { name: 'Snippet', exact: true })).toBeVisible()
  const row = page.locator('.snippets-section .row', { hasText: 'My note' }).first()
  await expect(row).toBeVisible()

  await row.locator('.entry').click()
  const view = page.getByRole('region', { name: 'Snippet', exact: true })
  await expect(view).toBeVisible()
  await editInPlace(page)
  const edit = page.getByRole('region', { name: 'Edit snippet' })
  await expect(edit).toBeVisible()
  await expect(docActions(page).getByRole('button', { name: 'Save', exact: true })).toBeDisabled()
  await edit.getByPlaceholder('Snippet name…').fill('My renamed note')
  await expect(docActions(page).getByRole('button', { name: 'Save', exact: true })).toBeEnabled()
  await docActions(page).getByRole('button', { name: 'Save', exact: true }).click()

  await expect(edit).toBeHidden()
  const saved = page.getByRole('region', { name: 'Snippet', exact: true })
  await closeSnippet(page)
  await expect(saved).toBeHidden()

  const rows = page.locator('.snippets-section .row')
  await expect(rows.filter({ hasText: 'My renamed note' })).toBeVisible()
  await expect(rows.filter({ hasText: /^My note$/ })).toHaveCount(0)

  const renamed = page.locator('.snippets-section .row', { hasText: 'My renamed note' }).first()
  await renamed.click({ button: 'right' })
  await page.getByRole('menuitem', { name: 'Delete…' }).click()
  const confirm = page.getByRole('dialog', { name: 'Delete snippet?' })
  await expect(confirm).toBeVisible()
  await confirm.getByRole('button', { name: 'Delete', exact: true }).click()

  await expect(page.getByText('My renamed note', { exact: true })).toBeHidden()
})
