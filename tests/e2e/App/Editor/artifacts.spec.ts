import type { ElectronApplication, Page } from '@playwright/test'
import {
  clickAppMenuItem,
  editInPlace,
  expect,
  saveSettings,
  showPanel,
  test
} from '../../Support/fixtures.ts'
import { afterTwoFrames } from '../../Support/frames.ts'
import { type Box } from '../../Support/boxOf.ts'

test.beforeEach(async ({ page }) => {
  await showPanel(page, 'snippets')
})

// Monaco paints stock 'vs' surfaces while the app tints its editors, and each
// fix chased one selector; so the symptom is asserted in pixels: nothing may
// paint brighter than the editor's own surface.

const SURFACE_MARGIN = 10 // 8-bit levels; a hairline of white on grey is ~40
const SPAN = 0.5 // a sliver worth seeing runs at least half the width

interface BrightestRow {
  readonly row: number
  readonly share: number
  readonly peak: number
  readonly surface: number
  readonly height: number
}

// Measured in main so the bitmap never crosses IPC: the worst row, as the share brighter than the surface.
async function brightestRow(app: ElectronApplication, rect: Box): Promise<BrightestRow> {
  return app.evaluate(
    async ({ BrowserWindow }, { area, margin }) => {
      const win = BrowserWindow.getAllWindows().find((shown) => !shown.isDestroyed())
      if (win === undefined) throw new Error('no window to capture')
      const image = await win.webContents.capturePage(area)
      const { width, height } = image.getSize()
      const bitmap = image.toBitmap() // BGRA
      const stride = bitmap.length / height
      const levelsOfRow = (y: number): number[] =>
        Array.from({ length: width }, (_unused, x) => {
          const start = y * stride + x * 4
          return (
            0.114 * bitmap.readUInt8(start) +
            0.587 * bitmap.readUInt8(start + 1) +
            0.299 * bitmap.readUInt8(start + 2)
          )
        })
      const rows = Array.from({ length: height }, (_unused, y) => levelsOfRow(y))

      const histogram = new Map<number, number>()
      for (const level of rows.flat()) {
        const rounded = Math.round(level)
        histogram.set(rounded, (histogram.get(rounded) ?? 0) + 1)
      }
      const [surface] = [...histogram.entries()].reduce<[number, number]>(
        (best, entry) => (entry[1] > best[1] ? entry : best),
        [0, -1]
      )

      const worst = rows
        .map((levels, y) => ({
          row: y,
          share: levels.filter((level) => level > surface + margin).length / width,
          peak: Math.round(Math.max(0, ...levels))
        }))
        .reduce((most, candidate) => (candidate.share > most.share ? candidate : most), {
          row: -1,
          share: 0,
          peak: surface
        })
      return { ...worst, surface, height }
    },
    { area: rect, margin: SURFACE_MARGIN }
  )
}

async function editorRect(page: Page): Promise<Box> {
  return page.evaluate(() => {
    const editor = document.querySelector(
      '.snippet-doc:not([style*="display: none"]) .editor-area .editor'
    )
    if (editor === null) throw new Error('no snippet editor is shown')
    const rect = editor.getBoundingClientRect()
    // Inset past the panel's own border, which is legitimately not the surface.
    return {
      x: Math.round(rect.x + 2),
      y: Math.round(rect.y + 2),
      width: Math.round(rect.width - 4),
      height: Math.round(rect.height - 4)
    }
  })
}

async function expectNoPaleSliver(
  app: ElectronApplication,
  page: Page,
  what: string
): Promise<void> {
  const worst = await brightestRow(app, await editorRect(page))
  expect(
    worst.share,
    `${what}: row ${String(worst.row)}/${String(worst.height)} paints ${(worst.share * 100).toFixed(0)}% of its width brighter than the editor surface (peak ${String(worst.peak)} vs surface ${String(worst.surface)})`
  ).toBeLessThan(SPAN)
}

// A sliver can only be missed on an editor that has not painted its lines yet.
async function editorPainted(page: Page): Promise<void> {
  await expect(page.locator('.snippet-doc:visible .view-line').first()).toBeVisible()
  await afterTwoFrames(page)
}

test('the snippet editor shows no pale sliver in view mode', async ({ app, page }) => {
  await page.locator('li.row').first().click()
  await expect(page.getByRole('region', { name: 'Snippet', exact: true })).toBeVisible()
  await editorPainted(page)
  await expectNoPaleSliver(app, page, 'view mode')
})

// Sepia's parchment ground is the furthest light ground from Monaco's near-white, so a leak shows there first.
test('the snippet editor shows no pale sliver on a tinted light ground', async ({ app, page }) => {
  // The Electron menu, not the in-app MenuBar, which macOS does not render.
  await clickAppMenuItem(app, 'Settings…')
  await expect(page.getByRole('dialog', { name: 'Settings' })).toBeVisible()
  await page.getByRole('button', { name: 'Use the Sepia theme' }).click()
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'sepia')
  await saveSettings(page)

  await page.locator('li.row').first().click()
  await expect(page.getByRole('region', { name: 'Snippet', exact: true })).toBeVisible()
  await editorPainted(page)
  await expectNoPaleSliver(app, page, 'sepia view mode')
})

test('the snippet editor shows no pale sliver in edit mode', async ({ app, page }) => {
  await page.locator('li.row').first().click()
  await editInPlace(page)
  await expect(page.getByRole('region', { name: 'Edit snippet' })).toBeVisible()
  await page.locator('.snippet-doc .editor').first().click()
  await editorPainted(page)
  await expectNoPaleSliver(app, page, 'edit mode')
})
