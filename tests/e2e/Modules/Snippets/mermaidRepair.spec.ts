import {
  docActions,
  expect,
  openNewSnippet,
  snippetMoreMenu,
  test
} from '../../Support/fixtures.ts'

// Only a real launch has Mermaid's parser. The input is what Word and Confluence
// produce: an em-dash arrow and a non-breaking space, neither of which looks wrong.
const BROKEN = 'flowchart TD\n  A[Start] —> B[End]\n  B --> C[Done]'

test('a diagram broken by a paste is repaired by its own button', async ({ page }) => {
  await openNewSnippet(page)
  const editor = page.getByRole('region', { name: 'New snippet' })
  await editor.getByPlaceholder('Snippet name…').fill('Pasted flow')
  await editor.locator('.editor').click()
  await page.keyboard.insertText(BROKEN)

  await expect(editor.getByText('Diagram preview', { exact: true })).toBeVisible()
  await expect(editor.locator('.mmd-preview .err')).toBeVisible()
  await expect(editor.locator('.mmd-preview .mermaid-diagram svg')).toHaveCount(0)

  const repair = async (): Promise<void> => {
    await snippetMoreMenu(page).click()
    await page.getByRole('menuitem', { name: 'Repair', exact: true }).click()
  }
  await repair()

  await expect(page.getByText('Repaired the diagram.')).toBeVisible()
  await expect(editor.locator('.mmd-preview .mermaid-diagram svg').first()).toBeVisible()
  await expect(editor.locator('.mmd-preview .err')).toHaveCount(0)

  await repair()
  await expect(page.getByText('Nothing to repair.')).toBeVisible()
})

// The repair must reach the stored source, not just the picture: the text is what gets pasted.
test('the repair is what gets saved', async ({ app, page }) => {
  await openNewSnippet(page)
  const editor = page.getByRole('region', { name: 'New snippet' })
  await editor.getByPlaceholder('Snippet name…').fill('Saved flow')
  await editor.locator('.editor').click()
  await page.keyboard.insertText(BROKEN)
  await snippetMoreMenu(page).click()
  await page.getByRole('menuitem', { name: 'Repair', exact: true }).click()
  await docActions(page).getByRole('button', { name: 'Save', exact: true }).click()
  await expect(editor).toBeHidden()

  // Reopened from the row, so the copy comes from the store, not the editor's buffer.
  await page
    .locator('.snippets-section .row', { hasText: 'Saved flow' })
    .first()
    .locator('.entry')
    .click()
  const view = page.getByRole('region', { name: 'Snippet', exact: true })
  await expect(view).toBeVisible()
  await app.evaluate(({ clipboard }) => {
    clipboard.clear()
  })
  const copy = docActions(page).getByRole('button', { name: 'Copy', exact: true })
  await copy.click()
  // The name stays put across the flash; only the visible word swaps.
  await expect(copy).toHaveClass(/copied/)

  const saved = await app.evaluate(({ clipboard }) => clipboard.readText())
  expect(saved).toContain('A[Start] --> B[End]')
  expect(saved).not.toContain('—')
  expect(saved).not.toContain(' ')
})

test('a saved diagram asks before Repair replaces it', async ({ page }) => {
  await openNewSnippet(page)
  const editor = page.getByRole('region', { name: 'New snippet' })
  await editor.getByPlaceholder('Snippet name…').fill('Kept flow')
  await editor.locator('.editor').click()
  await page.keyboard.insertText(BROKEN)
  await docActions(page).getByRole('button', { name: 'Save', exact: true }).click()
  await expect(editor).toBeHidden()

  await page
    .locator('.snippets-section .row', { hasText: 'Kept flow' })
    .first()
    .locator('.entry')
    .click()
  await expect(page.getByRole('region', { name: 'Snippet', exact: true })).toBeVisible()
  await snippetMoreMenu(page).click()
  await page.getByRole('menuitem', { name: 'Repair', exact: true }).click()

  const confirm = page.getByRole('dialog', { name: 'Repair this snippet?' })
  await expect(confirm).toBeVisible()
  await confirm.getByRole('button', { name: 'Repair', exact: true }).click()
  await expect(page.getByText('Repaired the diagram.')).toBeVisible()
})
