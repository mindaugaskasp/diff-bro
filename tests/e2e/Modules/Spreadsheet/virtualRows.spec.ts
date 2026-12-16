import type { ElectronApplication, Page } from '@playwright/test'
import { strToU8, zipSync } from 'fflate'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { expect, openSide, test } from '../../Support/fixtures.ts'

// jsdom has no scroll geometry, so whether a windowed sheet still scrolls its full height is answered here.

const XML = '<?xml version="1.0" encoding="UTF-8"?>'
const ROWS = 4000

const cell = (ref: string, text: string): string =>
  `<c r="${ref}" t="inlineStr"><is><t>${text}</t></is></c>`

function workbook(marker: string): Buffer {
  const rows = Array.from(
    { length: ROWS },
    (_slot, index) =>
      `<row r="${String(index + 1)}">${cell(`A${String(index + 1)}`, `row-${String(index)}`)}${cell(`B${String(index + 1)}`, `${marker}${String(index)}`)}</row>`
  ).join('')
  return Buffer.from(
    zipSync({
      'xl/workbook.xml': strToU8(
        `${XML}<workbook xmlns:r="r"><sheets>` +
          '<sheet name="Big" sheetId="1" r:id="rId1"/></sheets></workbook>'
      ),
      'xl/_rels/workbook.xml.rels': strToU8(
        `${XML}<Relationships><Relationship Id="rId1" ` +
          'Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" ' +
          'Target="worksheets/sheet1.xml"/></Relationships>'
      ),
      'xl/worksheets/sheet1.xml': strToU8(
        `${XML}<worksheet><sheetData>${rows}</sheetData></worksheet>`
      )
    })
  )
}

async function openBigSheet(app: ElectronApplication, page: Page): Promise<string> {
  const dir = mkdtempSync(join(tmpdir(), 'diffbro-virt-'))
  const left = join(dir, 'big-a.xlsx')
  const right = join(dir, 'big-b.xlsx')
  writeFileSync(left, workbook('v'))
  writeFileSync(right, workbook('w'))
  await openSide(app, page, 'left', left)
  await openSide(app, page, 'right', right)
  await expect(page.locator('.grids')).toBeVisible()
  return dir
}

test('a four-thousand-row sheet renders a screenful, not the sheet', async ({ app, page }) => {
  const dir = await openBigSheet(app, page)
  try {
    // Every row differs, so the count proves all were compared though few are drawn.
    await expect(page.locator('.status-band .cells')).toContainText(`${String(ROWS)} changed`)

    const drawn = await page.locator('.grid').first().locator('tbody tr:not(.pad)').count()
    expect(drawn).toBeGreaterThan(0)
    expect(drawn).toBeLessThan(120)

    const { scrollHeight, clientHeight } = await page.locator('.grids').evaluate((grids) => ({
      scrollHeight: grids.scrollHeight,
      clientHeight: grids.clientHeight
    }))
    expect(scrollHeight).toBeGreaterThan(ROWS * 20)
    expect(scrollHeight).toBeGreaterThan(clientHeight * 10)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test('scrolling to the bottom reaches the last row', async ({ app, page }) => {
  const dir = await openBigSheet(app, page)
  try {
    await page.locator('.grids').evaluate((grids) => {
      grids.scrollTo({ top: grids.scrollHeight })
    })
    await expect(
      page
        .locator('.grid')
        .first()
        .locator('tbody tr', { hasText: `row-${String(ROWS - 1)}` })
    ).toBeVisible()
    // Gone from the DOM entirely, never just hidden.
    await expect(
      page.locator('.grid').first().locator('tbody tr', { hasText: 'row-0' })
    ).toHaveCount(0)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

// One window drives BOTH grids, or the two sides would show different rows at one scroll position.
test('both grids show the same rows at the same scroll position', async ({ app, page }) => {
  const dir = await openBigSheet(app, page)
  try {
    await page.locator('.grids').evaluate((grids) => {
      grids.scrollTo({ top: 12_000 })
    })
    // Both grids in ONE frame: two round trips can straddle a re-render.
    const sample = (): Promise<{ rowLabel: string | null; top: number }[]> =>
      page.locator('.grid').evaluateAll((grids) =>
        grids.map((grid) => {
          const row = grid.querySelector('tbody tr:not(.pad)')
          const rowNumber = row?.querySelector('th.rownum')
          if (!row || !rowNumber) throw new Error('the grid drew no row')
          return { rowLabel: rowNumber.textContent, top: row.getBoundingClientRect().top }
        })
      )
    await expect.poll(async () => (await sample())[0]?.rowLabel).not.toBe('1')

    const [left, right] = await sample()
    if (!left || !right) throw new Error('two grids were expected')
    expect(left.rowLabel).toBe(right.rowLabel)
    expect(Math.abs(left.top - right.top)).toBeLessThan(2)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})
