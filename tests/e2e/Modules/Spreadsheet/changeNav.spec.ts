import type { ElectronApplication, Locator, Page } from '@playwright/test'
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { changePlace, countedChanges, expectInside } from '../../Support/changeSteps.ts'
import { clickAppMenuItem, expect, openSide, test } from '../../Support/fixtures.ts'

const ROW_COUNT = 300
const CHANGED_ROWS = [5, 150, 280]

const sheetWith = (changed: readonly number[], extra: string): string =>
  [
    'id,region,qty',
    ...Array.from({ length: ROW_COUNT }, (_unused, index) => {
      const row = index + 1
      return `${String(row)},North,${String(changed.includes(row) ? row * 1000 : row)}`
    }),
    extra
  ]
    .filter(Boolean)
    .join('\n')

async function openPair(
  ...[app, page, dir, changed]: [ElectronApplication, Page, string, readonly number[]]
): Promise<void> {
  mkdirSync(dir, { recursive: true })
  writeFileSync(join(dir, 'before.csv'), sheetWith([], ''))
  writeFileSync(join(dir, 'after.csv'), sheetWith(changed, changed.length > 0 ? '999,West,7' : ''))
  await openSide(app, page, 'left', join(dir, 'before.csv'))
  await openSide(app, page, 'right', join(dir, 'after.csv'))
  await expect(page.locator('.grids')).toBeVisible()
}

const grids = (page: Page): Locator => page.locator('.grids')
const ringedCell = (page: Page): Locator => page.locator('.grid').last().locator('td.cell-current')
const ringedRow = (page: Page): Locator => page.locator('.grid').last().locator('tr.current')

test('the grid counts its changes in the band and steps through them, ringing each in sight', async ({
  app,
  page,
  profileDir
}) => {
  await openPair(app, page, join(profileDir, 'pair'), CHANGED_ROWS)
  await expect(changePlace(page)).toHaveText('Change 1 of 4')
  expect(await countedChanges(page)).toBe(4)
  await expect(ringedCell(page)).toHaveText('5000')
  await expect(page.locator('.grid').first().locator('td.cell-current')).toHaveText('5')

  await clickAppMenuItem(app, 'Next Change')
  await expect(changePlace(page)).toHaveText('Change 2 of 4')
  await expect(ringedCell(page)).toHaveText('150000')
  await expectInside(ringedCell(page), grids(page))
  await expectInside(page.locator('.grid').first().locator('td.cell-current'), grids(page))

  await clickAppMenuItem(app, 'Next Change')
  await expect(ringedCell(page)).toHaveText('280000')
  await expectInside(ringedCell(page), grids(page))

  await clickAppMenuItem(app, 'Next Change')
  await expect(changePlace(page)).toHaveText('Change 4 of 4')
  await expect(ringedCell(page)).toHaveCount(0)
  await expect(ringedRow(page)).toContainText('West')
  await expectInside(ringedRow(page), grids(page))

  await clickAppMenuItem(app, 'Next Change')
  await expect(changePlace(page)).toHaveText('Change 1 of 4')
  await expect(ringedCell(page)).toHaveText('5000')
  await expectInside(ringedCell(page), grids(page))

  await clickAppMenuItem(app, 'Previous Change')
  await expect(changePlace(page)).toHaveText('Change 4 of 4')
  await expectInside(ringedRow(page), grids(page))
  await clickAppMenuItem(app, 'Previous Change')
  await expect(ringedCell(page)).toHaveText('280000')
})

test('the arrows in the grid band step the same way, and nothing else in the band moves', async ({
  app,
  page,
  profileDir
}) => {
  await openPair(app, page, join(profileDir, 'pair'), CHANGED_ROWS)
  const band = page.locator('.status-band')
  const cells = await band.locator('.cells').boundingBox()
  await band.getByRole('button', { name: 'Next change (F7)' }).click()
  await expect(changePlace(page)).toHaveText('Change 2 of 4')
  await band.getByRole('button', { name: 'Previous change (Shift+F7)' }).click()
  await expect(changePlace(page)).toHaveText('Change 1 of 4')
  expect(await band.locator('.cells').boundingBox()).toEqual(cells)
  const arrow = await band.getByRole('button', { name: 'Next change (F7)' }).boundingBox()
  const edge = await band.boundingBox()
  if (arrow === null || edge === null) throw new Error('the status band is not on screen')
  expect(arrow.height).toBe(20)
  expect(edge.x + edge.width - (arrow.x + arrow.width)).toBeLessThan(16)
})

test('two grids that match show no arrows', async ({ app, page, profileDir }) => {
  await openPair(app, page, join(profileDir, 'pair'), [])
  await expect(page.locator('.identical-row')).toBeVisible()
  await expect(page.locator('.change-steps')).toHaveCount(0)
})
