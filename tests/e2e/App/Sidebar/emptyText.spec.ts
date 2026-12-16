import { expect, showPanel, test } from '../../Support/fixtures.ts'

// Store getters drive the v-if; this pins what the reader sees so a getter tweak
// cannot leave stale help text above their own diffs.
test('the Saved diffs helper text disappears after saving one diff', async ({ page }) => {
  await showPanel(page, 'diffs')
  // "Empty" shows in several sections, so scope to the saved one.
  const saved = page.locator('.sidebar-section[data-section="saved"]')
  const emptyText = saved.locator('.empty-note')
  await expect(emptyText).toBeVisible()

  await page.getByRole('button', { name: 'Paste mode' }).click()
  await page.getByPlaceholder('Paste or type the original text').fill('a')
  await page.getByPlaceholder('Paste or type the changed text').fill('b')
  await page.getByRole('button', { name: 'Compare', exact: true }).click()
  await page.getByRole('button', { name: 'Save', exact: true }).click()
  const dialog = page.getByRole('dialog', { name: 'Save diff' })
  await dialog.getByLabel('Name', { exact: true }).fill('E2E empty-text diff')
  await dialog.getByRole('button', { name: 'Save', exact: true }).click()

  await expect(page.locator('li.diff', { hasText: 'E2E empty-text diff' })).toBeVisible()
  await expect(emptyText).toBeHidden()
})
