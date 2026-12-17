import type { ElectronApplication, Locator, Page } from '@playwright/test'
import {
  closeSnippet,
  docActions,
  editInPlace,
  enterPasteMode,
  expect,
  markSecret,
  openNewSnippet,
  showPanel,
  test
} from '../../Support/fixtures.ts'
import { afterTwoFrames } from '../../Support/frames.ts'
import { focusEditor, typeInEditor } from '../../Support/monaco.ts'

test.beforeEach(async ({ page }) => {
  await showPanel(page, 'snippets')
})

// capturePage runs in main, Mermaid lays out real SVG and Monaco's grammar loads late: jsdom has none.

const PNG_MAGIC = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])
const DIAGRAM = 'Example — Mermaid diagram'
// Not its v2, whose name starts the same.
const DIAGRAM_ROW = /Example — Mermaid diagram(?!, v2)/

async function shoot(page: Page, name: string): Promise<Locator> {
  await page.locator('.snippets-section .row', { hasText: name }).first().click()
  await expect(page.getByRole('region', { name: 'Snippet', exact: true })).toBeVisible()
  await docActions(page).getByRole('button', { name: 'Capture', exact: true }).click()
  const dialog = page.getByRole('dialog', { name: 'Export as image' })
  // The dialog opens before its picture: nothing below reads it while it waits.
  await expect(dialog.locator('.shot img')).toBeVisible()
  return dialog
}

const reportedSize = async (dialog: Locator): Promise<[number, number]> => {
  const note = await dialog.locator('.dialog-note').first().innerText()
  const size = /(\d+) × (\d+)/.exec(note)
  if (!size) throw new Error(`no size in "${note}"`)
  return [Number(size[1]), Number(size[2])]
}

function pngBytesOf(src: string | null): Buffer {
  const encoded = src?.split(',')[1]
  if (encoded === undefined) throw new Error('the preview has no data URL')
  return Buffer.from(encoded, 'base64')
}

const paneOf = (page: Page): Promise<{ paneHeight: number; dpr: number }> =>
  page.evaluate(() => {
    const content = document.querySelector('.content')
    if (!content) throw new Error('no content pane')
    return { paneHeight: content.getBoundingClientRect().height, dpr: window.devicePixelRatio }
  })

const modifiedLinesTop = (page: Page): Promise<number> =>
  page.evaluate(() => {
    const lines = document.querySelector('.editor.modified .view-lines')
    if (!lines) throw new Error('no modified editor')
    return lines.getBoundingClientRect().top
  })

// Pasted, not typed: Monaco auto-indents every Enter and at this length drops a keystroke.
async function createSnippet(
  ...[{ page, app }, name, body]: [{ page: Page; app: ElectronApplication }, string, string]
): Promise<void> {
  await openNewSnippet(page)
  const editor = page.getByRole('region', { name: 'New snippet' })
  await editor.getByPlaceholder('Snippet name…').fill(name)
  await app.evaluate(({ clipboard }, text) => {
    clipboard.writeText(text)
  }, body)
  // A paste fired before Monaco holds focus lands nowhere, so retry it while the editor is empty.
  await expect(async () => {
    await focusEditor(editor)
    await app.evaluate(({ BrowserWindow }) => {
      const target = BrowserWindow.getFocusedWindow() ?? BrowserWindow.getAllWindows()[0]
      if (!target) throw new Error('no window to paste into')
      target.webContents.paste()
    })
    await expect(editor.locator('.view-line').first()).not.toHaveText('', { timeout: 1000 })
  }).toPass({ timeout: 10000 })
  await docActions(page).getByRole('button', { name: 'Save', exact: true }).click()
  await expect(editor).toBeHidden()
}

// What leaves the app is the DIAGRAM, not the Mermaid source.
test('a Mermaid snippet is photographed as its rendered diagram', async ({ page }) => {
  // Watched while the shutter is open: afterwards the stage is already gone.
  await page.evaluate(() => {
    const stage = { hasSvg: false, hasCode: false, isSeen: false }
    Reflect.set(window, '__stage', stage)
    Reflect.set(
      window,
      '__timer',
      setInterval(() => {
        if (!document.querySelector('.content.capturing')) return
        stage.isSeen = true
        stage.hasSvg ||= document.querySelector('[data-capture-stage] svg') !== null
        stage.hasCode ||= document.querySelector('[data-capture-stage] .syn-line') !== null
      }, 5)
    )
  })

  const dialog = await shoot(page, DIAGRAM)
  const preview = dialog.locator('.shot img')
  await expect(preview).toBeVisible()

  const stage = await page.evaluate((): unknown => {
    const timer: unknown = Reflect.get(window, '__timer')
    if (typeof timer === 'number') clearInterval(timer)
    return Reflect.get(window, '__stage')
  })
  const flag = (key: string): unknown =>
    typeof stage === 'object' && stage !== null ? Reflect.get(stage, key) : undefined
  expect(flag('isSeen')).toBe(true)
  expect(flag('hasSvg')).toBe(true)
  expect(flag('hasCode')).toBe(false)

  await expect(preview).toHaveAttribute('alt', `Diagram: ${DIAGRAM}`)

  const bytes = pngBytesOf(await preview.getAttribute('src'))
  expect(bytes.subarray(0, 8).equals(PNG_MAGIC)).toBe(true)
  const [width, height] = await reportedSize(dialog)
  // The preview is a copy no wider than its dialog, in the proportions of the size reported.
  const shown = await preview.evaluate((img) => {
    if (!(img instanceof HTMLImageElement)) throw new Error('the preview is not an image')
    return { natural: [img.naturalWidth, img.naturalHeight], dpr: window.devicePixelRatio }
  })
  const shownWidth = Math.min(width, 720 * shown.dpr)
  expect(shown.natural).toEqual([shownWidth, Math.round((height * shownWidth) / width)])
})

// Shooting before Mermaid returns gives a blank frame; colour tells an empty page from a drawn one.
test('the diagram picture is drawn, not an empty frame', async ({ app, page }) => {
  const dialog = await shoot(page, DIAGRAM)
  await expect(dialog.locator('.shot img')).toBeVisible()

  await app.evaluate(({ clipboard }) => {
    clipboard.clear()
  })
  await dialog.getByRole('button', { name: 'Copy image' }).click()
  await expect(dialog.getByRole('button', { name: 'Copied' })).toBeVisible()

  const painted = await app.evaluate(({ clipboard }) => {
    const bitmap = clipboard.readImage().toBitmap()
    const seen = new Set<string>()
    for (let i = 0; i < bitmap.length; i += 4) seen.add(bitmap.subarray(i, i + 3).join(','))
    return seen.size
  })
  expect(painted).toBeGreaterThan(20)
})

// A SHORT diagram: the seeded one nearly fills the pane, so "cropped" and "run to the bottom" blur.
test('a captured snippet carries its name and is cropped to itself', async ({ app, page }) => {
  const smallName = 'Two-node diagram'
  await createSnippet({ page, app }, smallName, 'graph TD\n  A[One] --> B[Two]')
  const dialog = await shoot(page, smallName)
  const preview = dialog.locator('.shot img')
  await expect(preview).toBeVisible()
  await expect(preview).toHaveAttribute('alt', `Diagram: ${smallName}`)
  await expect(dialog.locator('.dialog-note').first()).toContainText('screenshot of this')

  const [width, height] = await reportedSize(dialog)
  expect(width).toBeGreaterThan(100)
  const { paneHeight, dpr } = await paneOf(page)
  expect(height).toBeLessThan(paneHeight * dpr * 0.75)
})

// The stage overlays the diff column: unmounting DiffViewer would rebuild Monaco and lose the place.
test('the live comparison survives the shot, scroll position and all', async ({ page }) => {
  const left = Array.from({ length: 200 }, (_slot, i) => `line ${String(i + 1)}`).join('\n')
  const right = left.replace('line 40', 'line 40 CHANGED')
  await enterPasteMode(page)
  await page.getByPlaceholder('Paste or type the original text').fill(left)
  await page.getByPlaceholder('Paste or type the changed text').fill(right)
  await page.getByRole('button', { name: 'Compare', exact: true }).click()
  await expect(page.locator('.diff-container')).toBeVisible()

  await page.locator('.editor.modified .view-line').first().click()
  const atTop = await modifiedLinesTop(page)
  await page.mouse.wheel(0, 900)
  await expect.poll(() => modifiedLinesTop(page)).toBeLessThan(atTop)
  await afterTwoFrames(page)
  const scrolled = await modifiedLinesTop(page)

  const dialog = await shoot(page, DIAGRAM)
  await expect(dialog.locator('.shot img')).toBeVisible()
  await dialog.locator('.dialog-actions').getByRole('button', { name: 'Close' }).click()
  await expect(dialog).toHaveCount(0)
  await closeSnippet(page)

  // Identity off the stats: Monaco renders only the rows in view, and the change is below them.
  await expect(page.locator('.status-band .add')).toHaveText('1 added')
  await expect(page.locator('.status-band .del')).toContainText('1 removed')
  const after = await modifiedLinesTop(page)
  expect(Math.abs(after - scrolled)).toBeLessThan(4)
})

test('a secret snippet offers no capture action', async ({ page }) => {
  await openNewSnippet(page)
  const editor = page.getByRole('region', { name: 'New snippet' })
  await editor.getByPlaceholder('Snippet name…').fill('Prod API key')
  await typeInEditor(editor, 'sk-live-DEADBEEF')
  await docActions(page).getByRole('button', { name: 'Save', exact: true }).click()
  await expect(editor).toBeHidden()
  await markSecret(page, 'Prod API key')

  await page.locator('.snippets-section .row', { hasText: 'Prod API key' }).first().click()
  const view = page.getByRole('region', { name: 'Snippet', exact: true })
  await expect(view).toBeVisible()
  await expect(docActions(page).getByRole('button', { name: 'Capture', exact: true })).toHaveCount(
    0
  )
  await closeSnippet(page)
  await page.locator('.snippets-section .row', { hasText: DIAGRAM_ROW }).first().click()
  await expect(docActions(page).getByRole('button', { name: 'Capture', exact: true })).toBeVisible()
})

test('the row hover actions carry no capture button', async ({ page }) => {
  const row = page.locator('.snippets-section .row', { hasText: DIAGRAM_ROW }).first()
  await row.hover()
  await expect(row.getByRole('button', { name: 'Copy to clipboard' })).toBeVisible()
  await expect(row.getByRole('button', { name: 'Export as image' })).toHaveCount(0)
})

// capturePage sees only what is composited, so a tall diagram scrolls and stitches.
test('a diagram taller than the pane is stitched, not cut at the fold', async ({ app, page }) => {
  const nodes = Array.from(
    { length: 60 },
    (_slot, i) => `  N${String(i)} --> N${String(i + 1)}`
  ).join('\n')
  await createSnippet({ page, app }, 'Tall flow', `flowchart TD\n${nodes}`)

  const dialog = await shoot(page, 'Tall flow')
  await expect(dialog.locator('.shot img')).toBeVisible()
  const [, height] = await reportedSize(dialog)

  const { paneHeight, dpr } = await paneOf(page)
  expect(height).toBeGreaterThan(paneHeight * dpr * 1.5)
})

test('a snippet is captured from the view its contents are shown in', async ({ page }) => {
  const dialog = await shoot(page, DIAGRAM)
  const preview = dialog.locator('.shot img')
  await expect(preview).toBeVisible()
  await expect(preview).toHaveAttribute('alt', `Diagram: ${DIAGRAM}`)
  const src = await preview.getAttribute('src')
  expect(pngBytesOf(src).subarray(0, 8).equals(PNG_MAGIC)).toBe(true)
})

test('the capture action is disabled while editing', async ({ page }) => {
  await page.locator('.snippets-section .row', { hasText: DIAGRAM_ROW }).first().click()
  await expect(page.getByRole('region', { name: 'Snippet', exact: true })).toBeVisible()
  const capture = docActions(page).getByRole('button', { name: 'Capture', exact: true })
  await expect(capture).toBeEnabled()
  await editInPlace(page)
  await expect(capture).toBeDisabled()
})

// A picture of text is a worse copy of what Copy already gives you.
test('only a Mermaid snippet offers capture', async ({ page }) => {
  await openNewSnippet(page)
  const editor = page.getByRole('region', { name: 'New snippet' })
  await editor.getByPlaceholder('Snippet name…').fill('Just some prose')
  await typeInEditor(editor, 'nothing to photograph here')
  await docActions(page).getByRole('button', { name: 'Save', exact: true }).click()
  await expect(editor).toBeHidden()

  await page.locator('.snippets-section .row', { hasText: 'Just some prose' }).first().click()
  const view = page.getByRole('region', { name: 'Snippet', exact: true })
  await expect(view).toBeVisible()
  await expect(docActions(page).getByRole('button', { name: 'Capture', exact: true })).toHaveCount(
    0
  )
  await expect(docActions(page).getByRole('button', { name: 'Copy', exact: true })).toBeVisible()
})
