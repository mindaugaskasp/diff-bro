import { expect, openMenu, test } from '../../Support/fixtures.ts'
import { clipboardText } from '../../Support/clipboard.ts'

// The XML tool is a rich panel (ToolXml): Pretty/Minify, an XPath-subset filter,
// and a collapsible element tree that reads attributes on the tag.
const SRC =
  '<catalog count="2"><book id="b1"><title>Dune</title></book>' +
  '<book id="b2"><title>Neuromancer</title></book></catalog>'

test('formats, filters via XPath, minifies and copies', async ({ app, page }) => {
  await openMenu(page, 'Tools', 'Format', 'XML')
  const dlg = page.getByRole('dialog', { name: 'XML' })
  await expect(dlg).toBeVisible()
  await dlg.getByLabel('XML', { exact: true }).fill(SRC)

  await expect(dlg.locator('.txm-text')).toContainText('<catalog count="2">')
  await expect(dlg.locator('.txm-text [class^="syn-"]').first()).toBeVisible()
  await dlg.locator('.seg-opt', { hasText: 'Tree' }).click()
  await expect(dlg.locator('.xt-tag').first()).toHaveText('catalog')
  await dlg.locator('.seg-opt', { hasText: 'Text' }).click()

  await dlg.getByLabel('XPath filter').fill('//title')
  await expect(dlg.locator('.txm-count')).toContainText('2 matches')

  // Attribute matches are values, not elements, so they list separately.
  await dlg.getByLabel('XPath filter').fill('//book/@id')
  await expect(dlg.locator('.txm-count')).toContainText('2 matches')
  await expect(dlg.locator('.txm-values')).toContainText('b1')
  await expect(dlg.locator('.txm-values')).toContainText('b2')

  await dlg.getByLabel('XPath filter').fill('')
  await dlg.locator('.seg-opt', { hasText: 'Minify' }).click()
  await expect(dlg.locator('.txm-text')).toHaveText(SRC)
  await dlg.locator('.txm-copy').click()
  await expect.poll(() => clipboardText(app)).toBe(SRC)
})

test('reports malformed XML with its location', async ({ page }) => {
  await openMenu(page, 'Tools', 'Format', 'XML')
  const dlg = page.getByRole('dialog', { name: 'XML' })
  await dlg.getByLabel('XML', { exact: true }).fill('<a>\n  <b></c>\n</a>')
  await expect(dlg.locator('.txm-err')).toBeVisible()
  await expect(dlg.locator('.txm-err')).toContainText('line')
})
