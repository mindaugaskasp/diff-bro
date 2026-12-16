import {
  docActions,
  expect,
  markSecret,
  openNewSnippet,
  showPanel,
  test
} from '../../Support/fixtures.ts'
import { typeInEditor } from '../../Support/monaco.ts'

test.beforeEach(async ({ page }) => {
  await showPanel(page, 'snippets')
})

// At its old 460px minimum the editor needed 578px of content, so it scrolled when dragged small.
test('the editor never scrolls at its smallest allowed size', async ({ page }) => {
  await openNewSnippet(page)
  const editor = page.getByRole('region', { name: 'New snippet' })
  await expect(editor).toBeVisible()

  // The declared :min-size, the smallest the resize handles will ever produce.
  await editor.evaluate((region) => {
    region.style.setProperty('width', '420px')
    region.style.setProperty('height', '620px')
  })
  const measured = await editor.evaluate((region) => {
    const area = region.querySelector('.editor-area')
    if (area === null) throw new Error('the editor has no code area')
    return {
      overflowY: region.scrollHeight - region.clientHeight,
      overflowX: region.scrollWidth - region.clientWidth,
      editorHeight: Math.round(area.getBoundingClientRect().height)
    }
  })
  expect(measured.overflowY).toBe(0)
  expect(measured.overflowX).toBe(0)
  expect(measured.editorHeight).toBeGreaterThanOrEqual(180)
})

// A SECRET snippet is not draggable at all, since its body must never reach a diff pane.
test('a draggable row shows a grab handle, a secret one does not', async ({ page }) => {
  const ordinary = page.locator('.row[draggable="true"]').first()
  await expect(ordinary).toBeVisible()
  expect(await ordinary.evaluate((row) => getComputedStyle(row).cursor)).toBe('grab')
  expect(
    await ordinary
      .locator('button')
      .first()
      .evaluate((button) => getComputedStyle(button).cursor)
  ).toBe('pointer')

  await openNewSnippet(page)
  const editor = page.getByRole('region', { name: 'New snippet' })
  await editor.getByPlaceholder('Snippet name…').fill('Vault token')
  await typeInEditor(editor, 'token=abc123')
  await docActions(page).getByRole('button', { name: 'Save', exact: true }).click()
  await markSecret(page, 'Vault token')

  const secret = page.locator('.row', { hasText: 'Vault token' }).first()
  await expect(secret).toHaveAttribute('draggable', 'false')
  expect(await secret.evaluate((row) => getComputedStyle(row).cursor)).not.toBe('grab')
})

// At --text-dim the header "+" scored under 3:1 on sepia and nord; row actions stay dim.
test('the section add button is inked, and row actions are not', async ({ page }) => {
  const add = page.locator('.actions-slot .btn-icon').first()
  await expect(add).toBeVisible()
  const [headerInk, rowInk] = await Promise.all([
    add.evaluate((button) => getComputedStyle(button).color),
    page
      .locator('.row .row-btn')
      .first()
      .evaluate((button) => getComputedStyle(button).color)
  ])
  expect(headerInk).not.toBe(rowInk)
})

// The cold-start case: an empty section has no rows to compete with, so it carries the real button.
test('an empty section offers a real button, a populated one does not', async ({ page }) => {
  const snippets = page.locator('.sidebar-section', { hasText: 'Snippets' }).first()
  await expect(snippets).toHaveCount(1)
  await expect(snippets.locator('.empty-cta')).toHaveCount(0)
  await showPanel(page, 'diffs')
  const cta = page.locator('.empty-cta .btn-primary')
  await expect(cta).toBeVisible()

  // A collapsed section still counts 1, so the click is what proves it.
  await cta.click()
  await expect(page.locator('.paste-pane, .paste-input, textarea').first()).toBeVisible()
})

// Reflowing hover actions once put a row action under a click on the row's middle.
test('hovering a row overlays its actions; its middle still opens the snippet', async ({
  page
}) => {
  const row = page.locator('.snippets-section .row').first()
  await row.hover()
  await expect(row.locator('.rowacts')).toBeVisible()
  const [rowBox, entryBox] = await Promise.all([
    row.boundingBox(),
    row.locator('.entry').boundingBox()
  ])
  if (rowBox === null || entryBox === null) throw new Error('the row is off screen')
  const middle = rowBox.x + rowBox.width / 2
  expect(entryBox.x).toBeLessThan(middle)
  expect(entryBox.x + entryBox.width).toBeGreaterThan(middle)

  await row.click()
  await expect(page.getByRole('region', { name: 'Snippet', exact: true })).toBeVisible()
})
