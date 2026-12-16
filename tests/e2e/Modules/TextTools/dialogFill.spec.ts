import type { Locator, Page } from '@playwright/test'
import { expect, showPanel, test } from '../../Support/fixtures.ts'
import {
  FILLING_TOOLS,
  type Fill,
  expectShares,
  fillFields,
  measureFill,
  spread
} from '../../Support/toolFill.ts'

interface FillScope {
  readonly bodySelector: string
  readonly rootSelector?: string
}

const IN_DIALOG: FillScope = { bodySelector: '.dialog .dialog-body', rootSelector: '.tt-body > *' }

async function openTool(page: Page, name: string): Promise<Locator> {
  await page.setViewportSize({ width: 1100, height: 760 })
  await showPanel(page, 'tools')
  await page.locator('.tt-tile').filter({ hasText: name }).first().click()
  const dialog = page.getByRole('dialog')
  await expect(dialog).toBeVisible()
  return dialog
}

const measure = (
  ...[page, boxes, scope = IN_DIALOG]: [Page, readonly string[], FillScope?]
): Promise<Fill> => page.evaluate(measureFill, { ...scope, boxes })

for (const tool of FILLING_TOOLS) {
  test(`${tool.tile}'s boxes share the dialog's free height`, async ({ page }) => {
    const dialog = await openTool(page, tool.tile)
    await fillFields(dialog, tool.fields)
    for (const box of tool.boxes) await expect(dialog.locator(box).first()).toBeVisible()
    const fill = await measure(page, tool.boxes)
    test.info().annotations.push({ type: 'fill', description: JSON.stringify(fill) })
    expect(fill.empty, 'free height under the last row').toBeLessThanOrEqual(2)
    expect(fill.isScrolling, 'the body scrolls at the shared size').toBe(false)
    expectShares(tool, fill)
    expect(fill.resizable, 'a filling box has no drag handle').toEqual([])
  })
}

test('Encrypt gives its input and output equal halves of the free height', async ({ page }) => {
  const dialog = await openTool(page, 'Encrypt')
  await dialog.locator('textarea:not([readonly])').fill('top secret')
  const fill = await measure(page, ['textarea'], { bodySelector: '.dialog .dialog-body' })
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
  if (!grip) throw new Error('the dialog resize grip is off screen')
  await page.mouse.move(grip.x + grip.width / 2, grip.y + grip.height / 2)
  await page.mouse.down()
  await page.mouse.move(grip.x + grip.width / 2, grip.y + 80, { steps: 4 })
  await page.mouse.up()
  const after = await measure(page, ['.tur-in', '.tur-out'])
  expect(after.empty).toBeLessThanOrEqual(2)
  expect(spread(after.heights)).toBeLessThanOrEqual(2)
  const [beforeIn = 0] = before.heights
  expect(after.heights[0]).toBeGreaterThan(beforeIn + 40)
})
