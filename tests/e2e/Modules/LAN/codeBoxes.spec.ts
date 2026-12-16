import type { Locator, Page } from '@playwright/test'
import { inStores } from '../../Support/dialogOpeners.ts'
import { expect, test } from '../../Support/fixtures.ts'

interface Rect {
  readonly x: number
  readonly y: number
  readonly width: number
  readonly height: number
  readonly top: number
  readonly right: number
  readonly bottom: number
  readonly left: number
}

// One launch, no second instance: the adding side's dialog is raised straight from its store.
async function showAddCode(page: Page): Promise<Locator> {
  await inStores(page, `st('lan').pairing = a`, {
    id: 'x',
    role: 'adder',
    stage: 'enter-code',
    fp: 'b'.repeat(64),
    name: 'Ana'
  })
  const adding = page.getByRole('dialog', { name: 'Add Ana' })
  await expect(adding).toBeVisible()
  return adding
}

const rects = (locator: Locator): Promise<Rect[]> =>
  locator.evaluateAll((elements) =>
    elements.map((element): Rect => {
      const { x, y, width, height, top, right, bottom, left } = element.getBoundingClientRect()
      return { x, y, width, height, top, right, bottom, left }
    })
  )

async function rectOf(locator: Locator): Promise<Rect> {
  const [rect] = await rects(locator)
  if (rect === undefined) throw new Error('nothing to measure')
  return rect
}

const ringOf = (cell: Locator): Promise<string> =>
  cell.evaluate((element) => getComputedStyle(element).boxShadow)

function boxAt(boxes: readonly Rect[], index: number): Rect {
  const box = boxes[index]
  if (box === undefined) throw new Error(`no code box ${String(index)}`)
  return box
}

test('the pairing code is six boxes in two groups of three, under one field', async ({ page }) => {
  const adding = await showAddCode(page)
  const cells = adding.locator('.code-cell')
  await expect(cells).toHaveCount(6)
  for (const cell of await cells.all()) await expect(cell).toBeVisible()

  const boxes = await rects(cells)
  const first = boxAt(boxes, 0)
  const last = boxAt(boxes, 5)
  for (const box of boxes) {
    expect(box.width).toBeGreaterThan(20)
    expect(box.top).toBeCloseTo(first.top, 0)
    expect(box.height).toBeCloseTo(first.height, 0)
  }
  const gaps = boxes.slice(1).map((box, i) => box.left - boxAt(boxes, i).right)
  expect(gaps.every((gap) => gap > 0)).toBe(true)
  expect(gaps[2]).toBeGreaterThan(gaps[0] ?? Number.NaN)

  const field = await rectOf(adding.getByTestId('lan-code-input'))
  expect(field.left).toBeLessThanOrEqual(first.left)
  expect(field.right).toBeGreaterThanOrEqual(last.right)
  expect(field.top).toBeLessThanOrEqual(first.top)
  expect(field.bottom).toBeGreaterThanOrEqual(first.bottom)

  const paste = await rectOf(adding.getByRole('button', { name: 'Paste' }))
  expect(paste.left).toBeGreaterThan(last.right)
  expect(paste.top).toBeGreaterThanOrEqual(first.top)
  expect(paste.bottom).toBeLessThanOrEqual(first.bottom)
})

test('typing fills the boxes in capitals and rings the next one', async ({ page }) => {
  const adding = await showAddCode(page)
  const cells = adding.locator('.code-cell')
  const input = adding.getByTestId('lan-code-input')

  const fifth = await rectOf(cells.nth(4))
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
