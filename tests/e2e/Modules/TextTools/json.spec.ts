import type { Locator } from '@playwright/test'
import { expect, openMenu, test } from '../../Support/fixtures.ts'
import { clipboardText } from '../../Support/clipboard.ts'

// The JSON tool is a rich panel (ToolJson): Pretty/Minify/Sort, a JSONPath-subset
// filter, and a syntax-colored collapsible tree.
const SRC =
  '{"id":1,"name":"Ada","items":[{"id":10,"name":"alpha"},{"id":20,"name":"beta"}],"log":"{\\"x\\":1}"}'

test('formats, filters via JSONPath, minifies and copies', async ({ app, page }) => {
  await openMenu(page, 'Tools', 'Format', 'JSON')
  const dlg = page.getByRole('dialog', { name: 'JSON' })
  await expect(dlg).toBeVisible()
  await dlg.getByLabel('JSON', { exact: true }).fill(SRC)

  await expect(dlg.locator('.tjs-text')).toContainText('"name": "Ada"')

  await dlg.getByLabel('JSONPath filter').fill('$.items[*].name')
  await expect(dlg.locator('.tjs-count')).toContainText('2 matches')
  await expect(dlg.locator('.tjs-text')).toContainText('alpha')
  await expect(dlg.locator('.tjs-text')).toContainText('beta')

  await dlg.getByLabel('JSONPath filter').fill('')
  await dlg.locator('.seg-opt', { hasText: 'Minify' }).click()
  await expect(dlg.locator('.tjs-text')).toContainText('{"id":1,"name":"Ada"')
  await dlg.locator('.tjs-copy').click()
  await expect.poll(() => clipboardText(app)).toContain('{"id":1,')
})

const FIXED_ROWS = ['.tjs-in-field', '.tjs-ctrls', '.tjs-block', '.tjs-bh .seg', '.tjs-copy']

async function rowBoxes(dlg: Locator): Promise<(string | null)[]> {
  const boxes = await Promise.all(FIXED_ROWS.map((row) => dlg.locator(row).boundingBox()))
  return boxes.map((box) =>
    box ? [box.x, box.y, box.width, box.height].map(Math.round).join(' ') : null
  )
}

test('the controls and the result box are there before typing, and nothing moves after', async ({
  page
}) => {
  await openMenu(page, 'Tools', 'Format', 'JSON')
  const dlg = page.getByRole('dialog', { name: 'JSON' })
  for (const row of FIXED_ROWS) await expect(dlg.locator(row)).toBeVisible()
  await expect(dlg.locator('.tjs-copy')).toBeDisabled()
  await expect(dlg.locator('.tjs-bh .seg-opt.on')).toHaveText('Text')
  const empty = await rowBoxes(dlg)
  expect(empty).not.toContain(null)

  await dlg.getByLabel('JSON', { exact: true }).fill(SRC)
  await expect(dlg.locator('.tjs-text')).toContainText('"name": "Ada"')
  await expect(dlg.locator('.tjs-copy')).toBeEnabled()
  expect(await rowBoxes(dlg)).toEqual(empty)

  await dlg.getByLabel('JSONPath filter').fill('$.items[*].name')
  await expect(dlg.locator('.tjs-count')).toContainText('2 matches')
  expect(await rowBoxes(dlg)).toEqual(empty)
})

test('Tree shows the same result in the same box', async ({ page }) => {
  await openMenu(page, 'Tools', 'Format', 'JSON')
  const dlg = page.getByRole('dialog', { name: 'JSON' })
  await dlg.getByLabel('JSON', { exact: true }).fill(SRC)
  await expect(dlg.locator('.tjs-text')).toBeVisible()
  const asText = await rowBoxes(dlg)

  await dlg.locator('.tjs-bh .seg-opt', { hasText: 'Tree' }).click()
  await expect(dlg.locator('.tjs-block .tjs-tree .jt-key').first()).toBeVisible()
  await expect(dlg.locator('.tjs-text')).toHaveCount(0)
  expect(await rowBoxes(dlg)).toEqual(asText)

  await dlg.locator('.tjs-bh .seg-opt', { hasText: 'Text' }).click()
  await expect(dlg.locator('.tjs-text')).toContainText('"name": "Ada"')
  await expect(dlg.locator('.tjs-tree')).toHaveCount(0)
})

test('reports invalid JSON where the result goes, without moving a box', async ({ page }) => {
  await openMenu(page, 'Tools', 'Format', 'JSON')
  const dlg = page.getByRole('dialog', { name: 'JSON' })
  const empty = await rowBoxes(dlg)
  await dlg.getByLabel('JSON', { exact: true }).fill('{ bad: }')
  await expect(dlg.locator('.tjs-block .tjs-err')).toBeVisible()
  expect(await rowBoxes(dlg)).toEqual(empty)
})
