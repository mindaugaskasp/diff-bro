import type { Locator, Page } from '@playwright/test'
import { docActions, expect, openNewSnippet, showPanel, test } from '../../../Support/fixtures.ts'
import { insertInEditor } from '../../../Support/monaco.ts'

const LONG = 'Staging database connection string'

async function pinSnippet(page: Page, name: string): Promise<void> {
  await openNewSnippet(page)
  const doc = page.getByRole('region', { name: 'New snippet' })
  await doc.getByPlaceholder('Snippet name…').fill(name)
  await insertInEditor(doc, 'select 1')
  await docActions(page).getByRole('button', { name: 'Save', exact: true }).click()
  await showPanel(page, 'snippets')
  const row = page.locator('.snippets-section .row', { hasText: name }).first()
  await row.hover()
  await row.locator('.star').click()
}

async function pinTool(page: Page, name: string): Promise<void> {
  await showPanel(page, 'tools')
  const cell = page.locator('.tt-cell', { hasText: name })
  await cell.hover()
  await cell.locator('.tt-pin').click()
}

interface TileShape {
  readonly left: number
  readonly top: number
  readonly height: number
  readonly face: string
  readonly shadow: string
  readonly edge: string
  readonly isWellAbove: boolean
  readonly isCentred: boolean
  readonly isNameInside: boolean
  readonly isCut: boolean
}

const tileShape = (tile: Locator): Promise<TileShape> =>
  tile.evaluate((element) => {
    const computed = getComputedStyle(element)
    const box = element.getBoundingClientRect()
    const wellNode = element.querySelector('.glyph-well')
    const name = element.querySelector('.row-2-name')
    if (wellNode === null || name === null) throw new Error('the tile has no well or no name')
    const well = wellNode.getBoundingClientRect()
    const label = name.getBoundingClientRect()
    return {
      left: box.left,
      top: box.top,
      height: box.height,
      face: computed.backgroundColor,
      shadow: computed.boxShadow,
      edge: computed.borderTopColor,
      isWellAbove: well.bottom <= label.top,
      isCentred: Math.abs(well.left + well.width / 2 - (box.left + box.width / 2)) < 1,
      isNameInside: label.left >= box.left - 0.5 && label.right <= box.right + 0.5,
      isCut: name.scrollWidth > name.clientWidth
    }
  })

const rowCountOf = (shapes: readonly TileShape[]): number =>
  new Set(shapes.map((shape) => Math.round(shape.top))).size

test('Tools is a three-column grid of plain tiles, the icon over its name', async ({ page }) => {
  await showPanel(page, 'tools')
  await page.mouse.move(0, 0)
  const group = page.locator('.tt-group', { hasText: 'Generate' })
  const shapes = await Promise.all(
    (await group.locator('.tt-tile').all()).map((tile) => tileShape(tile))
  )
  expect(shapes).toHaveLength(3)
  expect(rowCountOf(shapes)).toBe(1)
  for (const shape of shapes) {
    expect(shape.face).toBe('rgba(0, 0, 0, 0)')
    expect(shape.shadow).toBe('none')
    expect(shape.edge).toBe('rgba(0, 0, 0, 0)')
    expect(shape.isWellAbove).toBe(true)
    expect(shape.isCentred).toBe(true)
  }
})

test('a long pinned name stays on one line inside its tile, full in the tooltip', async ({
  page
}) => {
  await pinSnippet(page, 'Restart api')
  await pinSnippet(page, LONG)
  await showPanel(page, 'home')
  const pinned = page.locator('.home-pin .tile')
  await expect(pinned).toHaveCount(2)
  const [short, long] = await Promise.all([
    tileShape(pinned.filter({ hasText: 'Restart api' })),
    tileShape(pinned.filter({ hasText: 'Staging' }))
  ])
  expect(long.height).toBe(short.height)
  expect(long.isNameInside).toBe(true)
  expect(long.isCut).toBe(true)
  await expect(pinned.filter({ hasText: 'Staging' })).toHaveAttribute('data-tip', LONG)

  await pinTool(page, 'Regex')
  await showPanel(page, 'home')
  await expect(pinned).toHaveCount(3)
  const shapes = await Promise.all((await pinned.all()).map((tile) => tileShape(tile)))
  expect(rowCountOf(shapes)).toBe(1)
})
