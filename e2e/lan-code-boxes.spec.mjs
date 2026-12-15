import { test, expect } from './fixtures.mjs'

// One launch, no second instance: the adding side's dialog is raised straight from its store.
async function showAddCode(page) {
  await page.evaluate(() => {
    const pinia = document.querySelector('#app').__vue_app__.config.globalProperties.$pinia
    pinia._s.get('lan').pairing = {
      id: 'x',
      role: 'adder',
      stage: 'enter-code',
      fp: 'b'.repeat(64),
      name: 'Ana'
    }
  })
  const adding = page.getByRole('dialog', { name: 'Add Ana' })
  await expect(adding).toBeVisible()
  return adding
}

const rects = (locator) =>
  locator.evaluateAll((els) => els.map((el) => el.getBoundingClientRect().toJSON()))

const ringOf = (cell) => cell.evaluate((el) => getComputedStyle(el).boxShadow)

test('the pairing code is six boxes in two groups of three, under one field', async ({ page }) => {
  const adding = await showAddCode(page)
  const cells = adding.locator('.code-cell')
  await expect(cells).toHaveCount(6)
  for (const cell of await cells.all()) await expect(cell).toBeVisible()

  const boxes = await rects(cells)
  for (const box of boxes) {
    expect(box.width).toBeGreaterThan(20)
    expect(box.top).toBeCloseTo(boxes[0].top, 0)
    expect(box.height).toBeCloseTo(boxes[0].height, 0)
  }
  const gaps = boxes.slice(1).map((box, i) => box.left - boxes[i].right)
  expect(gaps.every((gap) => gap > 0)).toBe(true)
  expect(gaps[2]).toBeGreaterThan(gaps[0])

  const [field] = await rects(adding.getByTestId('lan-code-input'))
  expect(field.left).toBeLessThanOrEqual(boxes[0].left)
  expect(field.right).toBeGreaterThanOrEqual(boxes[5].right)
  expect(field.top).toBeLessThanOrEqual(boxes[0].top)
  expect(field.bottom).toBeGreaterThanOrEqual(boxes[0].bottom)

  const [paste] = await rects(adding.getByRole('button', { name: 'Paste' }))
  expect(paste.left).toBeGreaterThan(boxes[5].right)
  expect(paste.top).toBeGreaterThanOrEqual(boxes[0].top)
  expect(paste.bottom).toBeLessThanOrEqual(boxes[0].bottom)
})

test('typing fills the boxes in capitals and rings the next one', async ({ page }) => {
  const adding = await showAddCode(page)
  const cells = adding.locator('.code-cell')
  const input = adding.getByTestId('lan-code-input')

  const [fifth] = await rects(cells.nth(4))
  await page.mouse.click(fifth.x + fifth.width / 2, fifth.y + fifth.height / 2)
  await expect(input).toBeFocused()

  await input.pressSequentially('k7m')
  await expect(cells).toHaveText(['K', '7', 'M', '', '', ''])
  await expect(cells.nth(3)).toHaveClass(/\bis-next\b/)
  await expect(adding.locator('.code-cell.is-next')).toHaveCount(1)
  expect(await ringOf(cells.nth(3))).not.toBe('none')

  await input.blur()
  expect(await ringOf(cells.nth(3))).toBe('none')
  await expect(adding.getByRole('button', { name: 'Add', exact: true })).toBeDisabled()
})
