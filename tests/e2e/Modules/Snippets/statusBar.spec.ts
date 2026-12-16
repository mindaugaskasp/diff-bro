import type { Locator, Page } from '@playwright/test'
import {
  docActions,
  editInPlace,
  expect,
  openNewSnippet,
  showPanel,
  test
} from '../../Support/fixtures.ts'

async function openSnippet(page: Page): Promise<Locator> {
  await showPanel(page, 'snippets')
  await page.locator('li.row', { hasText: 'Example — Claude review' }).first().click()
  const doc = page.getByRole('region', { name: 'Snippet', exact: true })
  await expect(doc).toBeVisible()
  return doc
}
const statusBar = (page: Page): Locator => page.locator('.snippet-doc:visible .editor-status')

test('the status bar counts lines, characters and template tags', async ({ page }) => {
  await openSnippet(page)
  await expect(statusBar(page)).toContainText(/\d+ lines · \d+ characters/)
  await expect(statusBar(page).getByRole('button', { name: /3 template tags/ })).toBeVisible()
  await expect(statusBar(page)).toContainText('Claude prompt / link')
})

test('hovering template tags lists the fill-ins and the built-ins with their values', async ({
  page
}) => {
  await openSnippet(page)
  await statusBar(page)
    .getByRole('button', { name: /template tags/ })
    .hover()
  const pop = page.getByRole('dialog', { name: 'Template tags' })
  await expect(pop).toBeVisible()
  for (const fill of ['{{language}}', '{{file}}', '{{concern}}'])
    await expect(pop).toContainText(fill)
  await expect(pop).toContainText(`{{year}}`)
  await expect(pop).toContainText(String(new Date().getFullYear()))
  await page.keyboard.press('Escape')
  await expect(pop).toBeHidden()
})

test('while editing, the bar follows the caret', async ({ page }) => {
  await openSnippet(page)
  await editInPlace(page)
  const edit = page.getByRole('region', { name: 'Edit snippet' })
  await edit.locator('.editor').click()
  await page.keyboard.press('End')
  const caretAt = async (): Promise<{ line: number; col: number }> => {
    const match = /Ln (\d+), Col (\d+)/.exec((await statusBar(page).textContent()) ?? '')
    if (match === null) throw new Error('the status bar shows no caret position')
    const [, line, col] = match
    return { line: Number(line), col: Number(col) }
  }
  await expect(statusBar(page)).toContainText(/Ln \d+, Col \d+/)
  const before = await caretAt()
  await page.keyboard.press('ArrowLeft')
  await expect.poll(caretAt).toEqual({ line: before.line, col: before.col - 1 })
})

test('the bar zooms the code and shows the level', async ({ page }) => {
  await openSnippet(page)
  const lines = page.locator('.snippet-doc:visible .editor .view-lines').first()
  const fontPx = (): Promise<number> =>
    lines.evaluate((view) => parseFloat(getComputedStyle(view).fontSize))
  const before = await fontPx()
  await statusBar(page).getByRole('button', { name: 'Zoom in' }).click()
  await expect(statusBar(page)).toContainText('110%')
  await expect.poll(fontPx).toBeGreaterThan(before)
  await statusBar(page)
    .getByRole('button', { name: /Reset zoom/ })
    .click()
  await expect.poll(fontPx).toBe(before)
})

test('the name field no longer carries its own template-tags link', async ({ page }) => {
  await openSnippet(page)
  await editInPlace(page)
  await expect(page.locator('.snippet-doc:visible .tokens-hint')).toHaveCount(0)
})

test('a Mermaid hexagon is not a template tag, and copies without a fill-in', async ({ page }) => {
  await openNewSnippet(page)
  const doc = page.getByRole('region', { name: 'New snippet' })
  await doc.locator('.editor').click()
  await page.keyboard.insertText('flowchart TD\n  A{{Decide}} --> B')
  await expect(statusBar(page)).toContainText('Mermaid')
  await expect(statusBar(page).getByRole('button', { name: /template tag/i })).toHaveCount(0)

  await docActions(page).getByRole('button', { name: 'Copy', exact: true }).click()
  await expect(page.getByRole('dialog', { name: /Fill in/ })).toHaveCount(0)
})

test('a snippet with no fill-ins shows no template tags control', async ({ page }) => {
  await openNewSnippet(page)
  const doc = page.getByRole('region', { name: 'New snippet' })
  await doc.locator('.editor').click()
  await page.keyboard.insertText('kubectl rollout restart deployment/api')
  await expect(statusBar(page)).toContainText(/1 line/)
  await expect(statusBar(page).getByRole('button', { name: /template tag/i })).toHaveCount(0)

  await page.keyboard.insertText(' --namespace {{env}}')
  await expect(statusBar(page).getByRole('button', { name: /1 template tag/ })).toBeVisible()
})

// toBeVisible ignores an ancestor's overflow clip, so the popover is hit-tested.
test('clicking template tags opens a popover that is not clipped', async ({ page }) => {
  await openSnippet(page)
  await statusBar(page)
    .getByRole('button', { name: /template tags/ })
    .click()
  const pop = page.getByRole('dialog', { name: 'Template tags' })
  await expect(pop).toBeVisible()
  const isHit = await pop.evaluate((popover) => {
    const rect = popover.getBoundingClientRect()
    const hit = document.elementFromPoint(rect.left + rect.width / 2, rect.top + 12)
    return popover.contains(hit)
  })
  expect(isHit).toBe(true)
})
