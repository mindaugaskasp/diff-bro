import { test, expect, showPanel } from './fixtures.mjs'
import { FILLING_TOOLS, fillFields, measureFill, spread } from './toolFill.mjs'

const IN_DIALOG = { bodySelector: '.dialog .dialog-body', rootSelector: '.tt-body > *' }

async function openTool(page, name) {
  await page.setViewportSize({ width: 1100, height: 760 })
  await showPanel(page, 'tools')
  await page.locator('.tt-tile').filter({ hasText: name }).first().click()
  const dialog = page.getByRole('dialog')
  await expect(dialog).toBeVisible()
  return dialog
}

const measure = (page, boxes, scope = IN_DIALOG) => page.evaluate(measureFill, { ...scope, boxes })

for (const tool of FILLING_TOOLS) {
  test(`${tool.tile}'s boxes share the dialog's free height`, async ({ page }) => {
    const dialog = await openTool(page, tool.tile)
    await fillFields(dialog, tool.fields)
    for (const box of tool.boxes) await expect(dialog.locator(box).first()).toBeVisible()
    const fill = await measure(page, tool.boxes)
    test.info().annotations.push({ type: 'fill', description: JSON.stringify(fill) })
    expect(fill.empty, 'free height under the last row').toBeLessThanOrEqual(2)
    expect(fill.scrolls, 'the body scrolls at the shared size').toBe(false)
    expect(spread(fill.heights), `box heights ${fill.heights.join(', ')}`).toBeLessThanOrEqual(2)
    expect(fill.resizable, 'a filling box has no drag handle').toEqual([])
  })
}

test('Encrypt gives its input and output equal halves of the free height', async ({ page }) => {
  const dialog = await openTool(page, 'Encrypt')
  await dialog.locator('textarea:not([readonly])').fill('top secret')
  const fill = await measure(page, ['textarea'], {
    bodySelector: '.dialog .dialog-body',
    rootSelector: null
  })
  test.info().annotations.push({ type: 'fill', description: JSON.stringify(fill) })
  expect(fill.empty).toBeLessThanOrEqual(2)
  expect(spread(fill.heights), `box heights ${fill.heights.join(', ')}`).toBeLessThanOrEqual(2)
  expect(fill.resizable).toEqual([])
})

test('the boxes grow together as the dialog is dragged taller', async ({ page }) => {
  const dialog = await openTool(page, 'URL')
  await fillFields(dialog, [['URL or text', 'a b&c']])
  const before = await measure(page, ['.tur-in', '.tur-out'])
  const grip = await dialog.locator('.dlg-resize.s').boundingBox()
  await page.mouse.move(grip.x + grip.width / 2, grip.y + grip.height / 2)
  await page.mouse.down()
  await page.mouse.move(grip.x + grip.width / 2, grip.y + 80, { steps: 4 })
  await page.mouse.up()
  const after = await measure(page, ['.tur-in', '.tur-out'])
  expect(after.empty).toBeLessThanOrEqual(2)
  expect(spread(after.heights)).toBeLessThanOrEqual(2)
  expect(after.heights[0]).toBeGreaterThan(before.heights[0] + 40)
})
