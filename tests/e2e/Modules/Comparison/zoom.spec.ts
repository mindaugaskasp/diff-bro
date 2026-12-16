import type { Page } from '@playwright/test'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { clickAppMenuItem, expect, openSide, test } from '../../Support/fixtures.ts'

// Chromium's own zoom scaled the whole window and let the bar run past its
// minimum width; zoom now scales the comparison and nothing else.

async function pasteCompare(...[page, left, right]: [Page, string, string]): Promise<void> {
  await page.getByRole('button', { name: 'Paste mode' }).click()
  await page.getByPlaceholder('Paste or type the original text').fill(left)
  await page.getByPlaceholder('Paste or type the changed text').fill(right)
  await page.getByRole('button', { name: 'Compare', exact: true }).click()
  await expect(page.getByText('What are you comparing?')).toBeHidden()
}

interface Chrome {
  readonly innerWidth: number
  readonly toolbar: number | undefined
  readonly sidebar: number | undefined
}

// The layout's width in CSS pixels: setZoomLevel moves it, a diff-only zoom cannot.
const chrome = (page: Page): Promise<Chrome> =>
  page.evaluate(() => {
    const [toolbar, sidebar] = ['.toolbar', '.saved'].map((selector) => {
      const element = document.querySelector(selector)
      if (!element) throw new Error(`no ${selector} on the page`)
      return Math.round(element.getBoundingClientRect().width)
    })
    return { innerWidth: window.innerWidth, toolbar, sidebar }
  })

const editorFontPx = (page: Page): Promise<number> =>
  page
    .locator('.monaco-editor .view-lines')
    .first()
    .evaluate((lines) => Number.parseFloat(getComputedStyle(lines).fontSize))

test('zoom scales the diff and leaves the window alone', async ({ app, page }) => {
  await pasteCompare(page, 'alpha\nbeta', 'alpha\ngamma')
  await expect(page.locator('.monaco-diff-editor')).toBeVisible()

  const before = await chrome(page)
  const restingFont = await editorFontPx(page)
  expect(restingFont).toBeGreaterThan(0)

  await clickAppMenuItem(app, 'Zoom In')
  await clickAppMenuItem(app, 'Zoom In')

  await expect.poll(() => editorFontPx(page)).toBeGreaterThan(restingFont)
  // Under setZoomLevel all three change, so this tells the two zooms apart.
  expect(await chrome(page)).toEqual(before)

  await clickAppMenuItem(app, 'Reset Zoom')
  await expect.poll(() => editorFontPx(page)).toBe(restingFont)
})

test('zoom out steps below the resting size, and the ladder has ends', async ({ app, page }) => {
  await pasteCompare(page, 'alpha\nbeta', 'alpha\ngamma')
  const restingFont = await editorFontPx(page)

  await clickAppMenuItem(app, 'Zoom Out')
  await expect.poll(() => editorFontPx(page)).toBeLessThan(restingFont)

  for (let i = 0; i < 12; i++) await clickAppMenuItem(app, 'Zoom Out')
  expect(await editorFontPx(page)).toBeGreaterThan(0)
  const floor = await editorFontPx(page)
  await clickAppMenuItem(app, 'Zoom Out')
  expect(await editorFontPx(page)).toBe(floor)
})

// A zoom nobody can see is a zoom nobody can undo.
test('the level is shown while zoomed, and pressing it resets', async ({ app, page }) => {
  await pasteCompare(page, 'alpha\nbeta', 'alpha\ngamma')
  const chip = page.locator('.zoom-level')
  const restingFont = await editorFontPx(page)

  await expect(chip).toHaveCount(0)

  await clickAppMenuItem(app, 'Zoom In')
  await expect(chip).toBeVisible()
  await expect(chip).toHaveText('110%')
  await clickAppMenuItem(app, 'Zoom In')
  await expect(chip).toHaveText('125%')

  await chip.click()
  await expect(chip).toHaveCount(0)
  expect(await editorFontPx(page)).toBe(restingFont)
})

// The grid is virtualized on an exact row height: a font that grows without the
// row makes the spacers describe a list of a different size than the one drawn.
test('a zoomed grid keeps its rows and its row height in step', async ({ app, page }) => {
  // A delimited pair opens on the grid, and only files reach that path.
  const dir = mkdtempSync(join(tmpdir(), 'diffbro-zoom-csv-'))
  const left = join(dir, 'a.csv')
  const right = join(dir, 'b.csv')
  writeFileSync(left, 'id,name\n1,alpha\n2,beta\n')
  writeFileSync(right, 'id,name\n1,alpha\n2,BETA\n')
  try {
    await openSide(app, page, 'left', left)
    await openSide(app, page, 'right', right)

    const grid = page.locator('.grid').first()
    await expect(grid).toBeVisible()

    const rowBox = (): Promise<number> =>
      grid
        .locator('tbody tr')
        .first()
        .evaluate((row) => Math.round(row.getBoundingClientRect().height))
    const before = await rowBox()

    await clickAppMenuItem(app, 'Zoom In')
    await clickAppMenuItem(app, 'Zoom In')
    await expect.poll(rowBox).toBeGreaterThan(before)

    const declared = await page
      .locator('.grids')
      .evaluate((grids) =>
        Number.parseFloat(getComputedStyle(grids).getPropertyValue('--grid-row-h'))
      )
    expect(Math.abs((await rowBox()) - declared)).toBeLessThanOrEqual(1)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})
