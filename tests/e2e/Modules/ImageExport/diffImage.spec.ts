import type { Locator, Page } from '@playwright/test'
import { readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import {
  clickAppMenuItem,
  enterPasteMode,
  expect,
  stubSaveDialog,
  test
} from '../../Support/fixtures.ts'
import { boxOf } from '../../Support/boxOf.ts'

// capturePage runs in MAIN and a copy puts a bitmap on the OS clipboard; jsdom has
// neither a compositor nor a clipboard.

const PNG_MAGIC = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])

// Only a SAVED diff has the sidebar row the export starts from.
async function saveDiff(
  ...[page, name, texts]: [Page, string, (readonly [string, string])?]
): Promise<void> {
  const [left, right] = texts ?? ['alpha\nbravo\ncharlie', 'alpha\nBRAVO!\ncharlie']
  await enterPasteMode(page)
  await page.getByPlaceholder('Paste or type the original text').fill(left)
  await page.getByPlaceholder('Paste or type the changed text').fill(right)
  await page.getByRole('button', { name: 'Compare', exact: true }).click()
  await page.getByRole('button', { name: 'Save', exact: true }).click()
  const dialog = page.getByRole('dialog', { name: 'Save diff' })
  await dialog.getByLabel('Name', { exact: true }).fill(name)
  await dialog.getByRole('button', { name: 'Save', exact: true }).click()
  await expect(page.locator('li.diff', { hasText: name })).toBeVisible()
}

async function openImageExport(page: Page, name: string): Promise<Locator> {
  const row = page.locator('li.diff', { hasText: name })
  await row.hover()
  await row.getByRole('button', { name: 'Export as image' }).click()
  const dialog = page.getByRole('dialog', { name: 'Export as image' })
  // The dialog opens before its picture: nothing below reads it while it waits.
  await expect(dialog.locator('.shot img')).toBeVisible()
  return dialog
}

function dimensionsIn(note: string): [number, number] {
  const match = /(\d+) × (\d+)/.exec(note)
  if (!match) throw new Error(`no dimensions in "${note}"`)
  return [Number(match[1]), Number(match[2])]
}

interface PaneGeometry {
  readonly header: number
  readonly lineHeight: number
  readonly dpr: number
}

const paneGeometry = (page: Page): Promise<PaneGeometry> =>
  page.evaluate(() => {
    const [content, pane, line] = [
      '.content',
      '.diff-container',
      '.editor.modified .view-line'
    ].map((selector) => document.querySelector(selector)?.getBoundingClientRect())
    if (!content || !pane || !line) throw new Error('the comparison is not laid out')
    return { header: pane.top - content.top, lineHeight: line.height, dpr: window.devicePixelRatio }
  })

const contentRect = (page: Page): Promise<{ readonly width: number; readonly height: number }> =>
  page.evaluate(() => {
    const content = document.querySelector('.content')
    if (!content) throw new Error('no .content on the page')
    const { width, height } = content.getBoundingClientRect()
    return { width, height }
  })

const devicePixelRatio = (page: Page): Promise<number> =>
  page.evaluate(() => window.devicePixelRatio)

test('a saved diff exports a real screenshot of the diff view', async ({ page }) => {
  const name = 'E2E image diff'
  await saveDiff(page, name)
  const dialog = await openImageExport(page, name)

  const preview = dialog.locator('.shot img')
  await expect(preview).toBeVisible()

  const src = (await preview.getAttribute('src')) ?? ''
  expect(src.startsWith('data:image/png;base64,')).toBe(true)

  const bytes = Buffer.from(src.slice(src.indexOf(',') + 1), 'base64')
  expect(bytes.subarray(0, 8).equals(PNG_MAGIC)).toBe(true)
  expect(bytes.length).toBeGreaterThan(2000)

  const box = await preview.boundingBox()
  if (box === null) throw new Error('the preview is not on screen')
  expect(box.width).toBeGreaterThan(100)

  // The preview is a copy no wider than its dialog, in the proportions of the size reported.
  const [width, height] = dimensionsIn(await dialog.locator('.dialog-note').innerText())
  const natural = await preview.evaluate((img) =>
    img instanceof HTMLImageElement ? [img.naturalWidth, img.naturalHeight] : []
  )
  const dpr = await devicePixelRatio(page)
  const shownWidth = Math.min(width, 720 * dpr)
  expect(natural).toEqual([shownWidth, Math.round((height * shownWidth) / width)])

  // "High definition": the region in CSS pixels times the display's pixel ratio.
  const cssWidth = (await contentRect(page)).width
  expect(Math.abs(width - Math.round(cssWidth) * dpr)).toBeLessThanOrEqual(2)
})

test('the three actions keep their own widths, right-aligned, the primary last', async ({
  page
}) => {
  const name = 'E2E action row'
  await saveDiff(page, name)
  const dialog = await openImageExport(page, name)
  await expect(dialog.locator('.shot img')).toBeVisible()

  const row = dialog.locator('.dialog-actions')
  const buttons = row.locator('button')
  await expect(buttons).toHaveText(['Close', 'Save PNG…', 'Copy image'])
  await expect(buttons.last()).toHaveClass(/btn-primary/)

  const rowBox = await boxOf(row)
  const boxes = await Promise.all([0, 1, 2].map((place) => boxOf(buttons.nth(place))))
  for (const box of boxes) expect(box.width).toBeLessThan(rowBox.width / 3)
  const last = boxes[2]
  if (last === undefined) throw new Error('no third action')
  expect(Math.abs(last.x + last.width - (rowBox.x + rowBox.width))).toBeLessThanOrEqual(0.5)
  expect(boxes[0]?.x).toBeGreaterThan(rowBox.x + rowBox.width / 2)
})

test('the screenshot is of the saved diff, and excludes the app chrome', async ({ page }) => {
  await saveDiff(page, 'First diff')

  // A new tab: a vault-backed tab no longer offers the paste/file toggle.
  await page
    .locator('.diff-tabs')
    .getByRole('button', { name: 'New comparison', exact: true })
    .click()
  await enterPasteMode(page)
  await page.getByPlaceholder('Paste or type the original text').fill('zulu')
  await page.getByPlaceholder('Paste or type the changed text').fill('zulu\nyankee')
  await page.getByRole('button', { name: 'Compare', exact: true }).click()
  await expect(page.getByText('yankee').first()).toBeVisible()

  const dialog = await openImageExport(page, 'First diff')

  const preview = dialog.locator('.shot img')
  await expect(preview).toHaveAttribute('alt', 'Diff view of First diff')
  await expect(preview).toHaveJSProperty('complete', true)

  // Exporting once replaced the unsaved comparison AND marked it saved.
  await expect(page.getByText('yankee').first()).toBeVisible()
  await expect(page.getByText('BRAVO!')).toHaveCount(0)

  // Only real CSS can say the flags actually hide the toast and the pane labels.
  const hidden = await page.evaluate(() => {
    const content = document.querySelector('.content')
    if (!content) throw new Error('no .content on the page')
    // oxlint-disable-next-line unicorn/consistent-function-scoping -- runs in the page, out of the module's reach
    const isShown = (selector: string): boolean => {
      const found = document.querySelector(selector)
      return found ? getComputedStyle(found).display !== 'none' : false
    }
    content.classList.add('capturing')
    const first = { notice: isShown('.notice'), labels: isShown('.pane-labels') }
    content.classList.add('capturing-tail')
    const isTailShown = isShown('.pane-labels')
    content.classList.remove('capturing', 'capturing-tail')
    return { first, rest: isTailShown, labelsNormally: isShown('.pane-labels') }
  })
  expect(hidden.first).toEqual({ notice: false, labels: true })
  expect(hidden.rest).toBe(false)
  expect(hidden.labelsNormally).toBe(true)
})

test('the capture is cropped to the diff, not to the empty pane below it', async ({ page }) => {
  const name = 'E2E short diff'
  await saveDiff(page, name)
  const dialog = await openImageExport(page, name)
  const [width, height] = dimensionsIn(await dialog.locator('.dialog-note').innerText())

  // Three lines must not export as a full-height, mostly blank page.
  expect(height).toBeLessThan(width)

  const paneHeight = (await contentRect(page)).height
  const scale = await devicePixelRatio(page)
  expect(height).toBeLessThan(paneHeight * scale * 0.75)
})

test('copy puts a bitmap on the OS clipboard, and save writes a PNG', async ({ app, page }) => {
  const name = 'E2E clipboard image'
  await saveDiff(page, name)
  const dialog = await openImageExport(page, name)

  // navigator.clipboard is refused by the deny-all permission handler; the copy goes through main.
  await app.evaluate(({ clipboard }) => {
    clipboard.clear()
  })
  await dialog.getByRole('button', { name: 'Copy image' }).click()
  await expect(dialog.getByRole('button', { name: 'Copied' })).toBeVisible()
  const clipped = await app.evaluate(({ clipboard }) => {
    const image = clipboard.readImage()
    return { isEmpty: image.isEmpty(), size: image.getSize() }
  })
  expect(clipped.isEmpty).toBe(false)
  expect(clipped.size.width).toBeGreaterThan(100)

  const out = join(tmpdir(), `diffbro-e2e-${String(Date.now())}.png`)
  await stubSaveDialog(app, out)
  await dialog.getByRole('button', { name: 'Save PNG…' }).click()
  await expect(page.getByText(out)).toBeVisible()
  try {
    const written = readFileSync(out)
    expect(written.subarray(0, 8).equals(PNG_MAGIC)).toBe(true)
    expect(written.length).toBeGreaterThan(2000)
  } finally {
    rmSync(out, { force: true })
  }
})

test('closing the preview makes main drop the captured bitmap', async ({ page }) => {
  const name = 'E2E forget image'
  await saveDiff(page, name)
  const dialog = await openImageExport(page, name)
  await dialog.locator('.dialog-actions').getByRole('button', { name: 'Close' }).click()
  await expect(dialog).toHaveCount(0)

  const answer = await page.evaluate(() => window.api.copyImage({}))
  expect(answer).toEqual({ ok: false, error: 'nothing-captured' })
})

// Far taller than any window, and Monaco keeps no offscreen lines in the DOM, so
// the export has to scroll and stitch or it stops at the fold.
const TALL_LEFT = Array.from({ length: 300 }, (_unused, index) => `line ${String(index + 1)}`).join(
  '\n'
)
const TALL_RIGHT = TALL_LEFT.split('\n')
  .map((line, index) => (index % 50 === 7 ? `${line} CHANGED` : line))
  .join('\n')

test('a diff taller than the pane is exported whole, not cropped at the fold', async ({ page }) => {
  const name = 'E2E tall diff'
  await saveDiff(page, name, [TALL_LEFT, TALL_RIGHT])
  const dialog = await openImageExport(page, name)

  const [, height] = dimensionsIn(await dialog.locator('.dialog-note').first().innerText())

  const paneHeight = (await contentRect(page)).height
  const dpr = await devicePixelRatio(page)
  // A single capturePage is bounded by the pane, so this passes only if strips were joined.
  expect(height).toBeGreaterThan(paneHeight * dpr * 1.5)
})

test('the exported picture actually carries the diff highlighting', async ({ app, page }) => {
  const name = 'E2E highlighted diff'
  await saveDiff(page, name)
  const dialog = await openImageExport(page, name)

  await app.evaluate(({ clipboard }) => {
    clipboard.clear()
  })
  await dialog.getByRole('button', { name: 'Copy image' }).click()
  await expect(dialog.getByRole('button', { name: 'Copied' })).toBeVisible()

  // Shot before Monaco's diff worker returned, the picture had no tints at all;
  // they are the only strongly coloured pixels in the frame.
  const colouredPixels = await app.evaluate(({ clipboard }) => {
    const bitmap = clipboard.readImage().toBitmap()
    let count = 0
    for (let i = 0; i + 2 < bitmap.length; i += 4) {
      const blue = bitmap.readUInt8(i)
      const green = bitmap.readUInt8(i + 1)
      const red = bitmap.readUInt8(i + 2)
      if (Math.max(red, green, blue) - Math.min(red, green, blue) > 24) count++
    }
    return count
  })
  expect(colouredPixels).toBeGreaterThan(500)
})

async function pasteCompare(...[page, left, right]: [Page, string, string]): Promise<void> {
  await enterPasteMode(page)
  await page.getByPlaceholder('Paste or type the original text').fill(left)
  await page.getByPlaceholder('Paste or type the changed text').fill(right)
  await page.getByRole('button', { name: 'Compare', exact: true }).click()
  await expect(page.locator('.diff-container')).toBeVisible()
}

test("the export dialog's actions share a width", async ({ page }) => {
  await saveDiff(page, 'E2E button widths')
  const dialog = await openImageExport(page, 'E2E button widths')
  await expect(dialog.locator('.shot img')).toBeVisible()
  const widths = await dialog
    .locator('.dialog-actions .btn')
    .evaluateAll((buttons) =>
      buttons.map((button) => Math.round(button.getBoundingClientRect().width))
    )
  expect(widths.length).toBe(3)
  expect(new Set(widths).size).toBe(1)
})

const shotHeight = async (page: Page): Promise<number> => {
  const dialog = page.getByRole('dialog', { name: 'Export as image' })
  await expect(dialog.locator('.shot img')).toBeVisible()
  const [, height] = dimensionsIn(await dialog.locator('.dialog-note').first().innerText())
  await dialog.locator('.dialog-actions').getByRole('button', { name: 'Close' }).click()
  await expect(dialog).toHaveCount(0)
  return height
}

async function extendSelection(page: Page, rows: number): Promise<void> {
  for (let i = 0; i < rows; i++) await page.keyboard.press('Shift+ArrowDown')
}

test('selected lines are exported on their own, not the whole diff', async ({ page }) => {
  await pasteCompare(page, TALL_LEFT, TALL_RIGHT)

  await page.getByRole('button', { name: 'Capture', exact: true }).click()
  const whole = await shotHeight(page)

  await page.locator('.editor.modified .view-line').nth(2).click()
  await extendSelection(page, 5)

  const { header, lineHeight, dpr } = await paneGeometry(page)

  await page.getByRole('button', { name: 'Capture', exact: true }).click()
  const selected = await shotHeight(page)

  // Whatever sits above the editor plus exactly the six chosen lines.
  expect(selected).toBeCloseTo((header + 6 * lineHeight) * dpr, -1)
  expect(selected).toBeLessThan(whole / 4)
})

test('the toolbar export needs a comparison, and covers everything without a selection', async ({
  page
}) => {
  const button = page.getByRole('button', { name: 'Capture', exact: true })
  await expect(button).toHaveCount(0)

  await pasteCompare(page, 'alpha\nbravo\ncharlie', 'alpha\nBRAVO!\ncharlie')
  await expect(button).toBeEnabled()
  await button.click()
  expect(await shotHeight(page)).toBeGreaterThan(0)
})

// Each pane keeps its own selection, so a range on one side then the other re-shot stale lines.
test('a fresh selection replaces the previous one, on either side', async ({ page }) => {
  await pasteCompare(page, TALL_LEFT, TALL_RIGHT)

  const { lineHeight, header, dpr } = await paneGeometry(page)
  const linesIn = (height: number): number => Math.round((height / dpr - header) / lineHeight)

  await page.locator('.editor.modified .view-line').nth(1).click()
  await extendSelection(page, 2)
  await page.getByRole('button', { name: 'Capture', exact: true }).click()
  expect(linesIn(await shotHeight(page))).toBe(3)

  await page.locator('.editor.original .view-line').nth(1).click()
  await extendSelection(page, 6)
  await page.getByRole('button', { name: 'Capture', exact: true }).click()
  expect(linesIn(await shotHeight(page))).toBe(7)

  // Collapsing back to a caret means "not those lines any more".
  await page.locator('.editor.original .view-line').nth(1).click()
  await page.getByRole('button', { name: 'Capture', exact: true }).click()
  expect(linesIn(await shotHeight(page))).toBeGreaterThan(20)
})

test('the selection highlight is hidden while the shutter is open', async ({ page }) => {
  await pasteCompare(page, TALL_LEFT, TALL_RIGHT)
  await page.locator('.editor.modified .view-line').nth(1).click()
  await extendSelection(page, 5)

  // Computed style, not pixel colour: an unfocused Monaco repaints the selection grey.
  const shown = await page.evaluate(() => {
    const content = document.querySelector('.content')
    if (!content) throw new Error('no .content on the page')
    // oxlint-disable-next-line unicorn/consistent-function-scoping -- runs in the page, out of the module's reach
    const isShown = (selector: string): boolean | null => {
      const found = document.querySelector(selector)
      return found ? getComputedStyle(found).display !== 'none' : null
    }
    const before = {
      selection: isShown('.editor.modified .selected-text'),
      cursor: isShown('.editor.modified .cursor')
    }
    content.classList.add('capturing')
    const during = {
      selection: isShown('.editor.modified .selected-text'),
      cursor: isShown('.editor.modified .cursor')
    }
    content.classList.remove('capturing')
    return { before, during }
  })

  expect(shown.before.selection).toBe(true)
  expect(shown.during).toEqual({ selection: false, cursor: false })
})

// "Nothing yet" from the diff worker once flashed the identical banner; a poll
// would miss a transient, so every mutation is recorded.
test('opening a saved diff never flashes "both sides are identical"', async ({ page }) => {
  await saveDiff(page, 'Flash check', [TALL_LEFT, TALL_RIGHT])
  const row = page.locator('li.diff', { hasText: 'Flash check' })

  await page.evaluate(() => {
    Reflect.set(window, '__identicalSeen', document.querySelector('.identical-row') !== null)
    new MutationObserver(() => {
      if (document.querySelector('.identical-row')) Reflect.set(window, '__identicalSeen', true)
    }).observe(document.body, { childList: true, subtree: true })
  })

  // The very comparison already on screen: nothing about the diff changes.
  await row.locator('.stack').click()
  await expect(page.getByText('line 8 CHANGED').first()).toBeVisible()
  await page.waitForTimeout(600)

  expect(await page.evaluate(() => Reflect.get(window, '__identicalSeen') === true)).toBe(false)
})

test('two genuinely identical sides still say so', async ({ page }) => {
  await pasteCompare(page, 'same\nlines', 'same\nlines')
  await expect(page.locator('.identical-row')).toBeVisible()
})

// The menu path never touches the pointer, so the Capture tip stays up over the
// region; it is teleported to <body>, out of `.capturing`'s reach.
test('a hovering tooltip is not photographed with the diff', async ({ app, page }) => {
  await enterPasteMode(page)
  await page.getByPlaceholder('Paste or type the original text').fill('alpha\nbeta')
  await page.getByPlaceholder('Paste or type the changed text').fill('alpha\nGAMMA')
  await page.getByRole('button', { name: 'Compare', exact: true }).click()
  await expect(page.locator('.diff-container')).toBeVisible()

  await page.getByRole('button', { name: /^Capture/ }).hover()
  await expect(page.locator('.tip-bubble')).toBeVisible()

  // Sampled while the shutter is open: once the dialog opens it steals focus and the tip goes.
  await page.evaluate(() => {
    Reflect.set(window, '__tipLeak', false)
    Reflect.set(
      window,
      '__tipTimer',
      setInterval(() => {
        if (document.querySelector('.content.capturing') && document.querySelector('.tip-bubble')) {
          Reflect.set(window, '__tipLeak', true)
        }
      }, 5)
    )
  })

  await clickAppMenuItem(app, 'Diff as Image…')
  await expect(page.getByRole('dialog', { name: 'Export as image' })).toBeVisible()

  const hasLeaked = await page.evaluate(() => {
    const timer: unknown = Reflect.get(window, '__tipTimer')
    if (typeof timer === 'number') clearInterval(timer)
    return Reflect.get(window, '__tipLeak') === true
  })
  expect(hasLeaked).toBe(false)
})

// As a flex container the paragraph made every text run its own column.
test('a warning note reads as one sentence, not as columns', async ({ page }) => {
  await saveDiff(page, 'E2E warn note')
  const dialog = await openImageExport(page, 'E2E warn note')
  await expect(dialog).toBeVisible()

  const laidOut = await page.evaluate(() => {
    const note = document.createElement('p')
    note.className = 'dialog-note warn'
    note.innerHTML = 'Raise <strong id="probe">Diff image height</strong> in Settings to capture.'
    document.querySelector('.dialog')?.appendChild(note)
    const probe = note.querySelector('#probe')
    if (!probe) throw new Error('the probe did not render')
    const strong = probe.getBoundingClientRect()
    const box = note.getBoundingClientRect()
    const { display } = getComputedStyle(note)
    note.remove()
    return { display, strongLeft: strong.left, boxLeft: box.left, strongWidth: strong.width }
  })
  expect(laidOut.display).not.toBe('flex')
  // Inline flow: the bold run starts after the text before it.
  expect(laidOut.strongLeft).toBeGreaterThan(laidOut.boxLeft)
})
