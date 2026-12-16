import type { ElectronApplication, Locator, Page } from '@playwright/test'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import {
  closeViewMenu,
  expect,
  openSide,
  openViewMenu,
  setViewOption,
  test
} from '../../Support/fixtures.ts'

// The toggle routing a text comparison to the grid viewer, and the grids sizing
// themselves, exist only in a real launch.

const LEFT = 'id,region,qty\n1,North,100\n2,West,50\n'
const RIGHT = 'id,region,qty\n1,North,140\n3,Central,70\n'

interface Pair {
  readonly left: string
  readonly right: string
  readonly ext?: string
}

async function loadPair(
  ...[app, page, { left, right, ext = 'csv' }]: [ElectronApplication, Page, Pair]
): Promise<string> {
  const dir = mkdtempSync(join(tmpdir(), 'diffbro-csv-'))
  const leftPath = join(dir, `a.${ext}`)
  const rightPath = join(dir, `b.${ext}`)
  writeFileSync(leftPath, left)
  writeFileSync(rightPath, right)
  await openSide(app, page, 'left', leftPath)
  await openSide(app, page, 'right', rightPath)
  return dir
}

async function leftEdge(locator: Locator): Promise<number> {
  const box = await locator.boundingBox()
  if (box === null) throw new Error('the checkbox is not on screen')
  return Math.round(box.x)
}

// They keep their slots and grey out rather than vanish, so the control just
// pressed stays under the cursor.
test('the Monaco-only toggles grey out once the grid is showing', async ({ app, page }) => {
  const dir = mkdtempSync(join(tmpdir(), 'diffbro-csv-toggles-'))
  const left = join(dir, 'a.csv')
  const right = join(dir, 'b.csv')
  writeFileSync(left, 'id,name\n1,alpha\n2,beta\n')
  writeFileSync(right, 'id,name\n1,alpha\n2,BETA\n')

  try {
    await openSide(app, page, 'left', left)
    await openSide(app, page, 'right', right)

    await expect(page.locator('.grid').first()).toBeVisible()

    const panel = await openViewMenu(page)
    const splitBox = panel.getByRole('checkbox', { name: 'Split view' })
    const whitespaceBox = panel.getByRole('checkbox', { name: 'Ignore whitespace' })
    const gridBox = panel.getByRole('checkbox', { name: 'Grid' })
    await expect(splitBox).toBeDisabled()
    await expect(whitespaceBox).toBeDisabled()
    const splitX = await leftEdge(splitBox)

    await gridBox.uncheck()
    await expect(splitBox).toBeEnabled()
    await expect(whitespaceBox).toBeEnabled()
    expect(await leftEdge(splitBox)).toBe(splitX)

    await gridBox.check()
    await expect(splitBox).toBeDisabled()
    expect(await leftEdge(splitBox)).toBe(splitX)
  } finally {
    rmSync(dir, { force: true, recursive: true })
  }
})

// A spreadsheet read as lines is unreadable, so a delimited pair opens on the grid.
test('a CSV pair opens as a grid, and the toggle returns it to text', async ({ app, page }) => {
  const dir = await loadPair(app, page, { left: LEFT, right: RIGHT })
  try {
    const panel = await openViewMenu(page)
    await expect(panel.getByRole('checkbox', { name: 'Grid' })).toBeChecked()
    await closeViewMenu(page)

    await setViewOption(page, 'Grid', false)
    await expect(page.locator('.grids')).toHaveCount(0)
    await setViewOption(page, 'Grid')

    await expect(page.locator('.grids')).toBeVisible()
    await expect(page.locator('.sheet-tabs .tab')).toHaveCount(1)

    await expect(page.locator('.grid td.cell-chg', { hasText: '100' })).toBeVisible()
    await expect(page.locator('.grid td.cell-chg', { hasText: '140' })).toBeVisible()

    await expect(page.locator('.grid tr.removed', { hasText: 'West' })).toBeVisible()
    await expect(page.locator('.grid tr.added', { hasText: 'Central' })).toBeVisible()
    await expect(page.locator('.status-band .cells')).toHaveText('1 changed')

    await setViewOption(page, 'Grid', false)
    await expect(page.locator('.grids')).toHaveCount(0)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test('keeps a quoted delimiter inside its cell', async ({ app, page }) => {
  const dir = await loadPair(app, page, {
    left: 'name,note\n"Doe, Jane",ok\n',
    right: 'name,note\n"Doe, Jane",changed\n'
  })
  try {
    await setViewOption(page, 'Grid')
    await expect(page.locator('.grid td', { hasText: 'Doe, Jane' }).first()).toBeVisible()
    // The gutter plus two data columns: the quoted comma stayed put.
    await expect(page.locator('.grid').first().locator('thead th')).toHaveCount(3)
    await expect(page.locator('.grid td.cell-chg', { hasText: 'changed' })).toBeVisible()
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test('offers no grid when only one side is delimited', async ({ app, page }) => {
  const dir = mkdtempSync(join(tmpdir(), 'diffbro-csv-'))
  const csvPath = join(dir, 'a.csv')
  const txtPath = join(dir, 'b.txt')
  writeFileSync(csvPath, LEFT)
  writeFileSync(txtPath, LEFT)
  try {
    await openSide(app, page, 'left', csvPath)
    await openSide(app, page, 'right', txtPath)
    const panel = await openViewMenu(page)
    await expect(panel.getByRole('checkbox', { name: 'Grid' })).toHaveCount(0)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})
