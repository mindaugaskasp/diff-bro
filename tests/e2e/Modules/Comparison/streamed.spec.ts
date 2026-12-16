import { closeSync, mkdtempSync, openSync, rmSync, writeFileSync, writeSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { expect, openSide, paneLabel, test } from '../../Support/fixtures.ts'

// The line index, windowed IPC reads and virtualized rows need a real filesystem
// and layout. The files sit past the 32 MB streamThresholdBytes.

// Every line is unique so the alignment has real anchors to find.
const TARGET_BYTES = 34 * 1024 * 1024
const FILLER = 'lorem ipsum dolor sit amet consectetur adipiscing elit sed do'
// Padded to FILLER's width: a length difference would shift the line COUNT.
const EDITED = 'THIS LINE WAS EDITED ON THE RIGHT'.padEnd(FILLER.length, '.')
// `line ` + 9 digits + ' ' + body + '\n'
const LINE_BYTES = 5 + 9 + 1 + FILLER.length + 1
const LINE_COUNT = Math.ceil(TARGET_BYTES / LINE_BYTES)
const BATCH_LINES = 20_000

function batchOf(...[from, until, editAt]: [number, number, number]): string {
  let batch = ''
  for (let line = from; line < until; line++) {
    batch += `line ${String(line).padStart(9, '0')} ${line === editAt ? EDITED : FILLER}\n`
  }
  return batch
}

// A batch at a time: one 34 MB string in memory is what the feature exists to avoid.
function bigFileAt(path: string, editAt = -1): number {
  const file = openSync(path, 'w')
  try {
    for (let line = 0; line < LINE_COUNT; line += BATCH_LINES) {
      writeSync(file, batchOf(line, Math.min(LINE_COUNT, line + BATCH_LINES), editAt))
    }
  } finally {
    closeSync(file)
  }
  return LINE_COUNT
}

test('compares two files too large to hold, streamed', async ({ app, page }) => {
  test.setTimeout(180_000)
  const dir = mkdtempSync(join(tmpdir(), 'diffbro-streamed-'))
  const leftPath = join(dir, 'huge-left.log')
  const rightPath = join(dir, 'huge-right.log')
  const editLine = 5000
  const lines = bigFileAt(leftPath)
  bigFileAt(rightPath, editLine)

  try {
    await openSide(app, page, 'left', leftPath)
    await expect(paneLabel(page, 'left')).toHaveText('huge-left.log')

    await openSide(app, page, 'right', rightPath)

    const marker = page.locator('.stream-mark')
    await expect(marker).toBeVisible()
    await expect(marker.locator('.mark-title')).toHaveText('Streamed')
    await expect(marker.locator('.mark-why')).toContainText('Read from disk as you scroll')
    await expect(marker.locator('.mark-limits')).toContainText('unavailable')
    await expect(page.locator('.diff-container')).toHaveCount(0)

    const rows = page.locator('.stream-rows')
    await expect(rows).toBeVisible()
    await expect(page.locator('.srow').first()).toBeVisible({ timeout: 120_000 })

    const measure = (): Promise<{ scrollHeight: number; clientHeight: number; rendered: number }> =>
      rows.evaluate((scroller) => ({
        scrollHeight: scroller.scrollHeight,
        clientHeight: scroller.clientHeight,
        rendered: scroller.querySelectorAll('.srow').length
      }))
    // The spacers reach full height a frame or two after a 68 MB index lands.
    await expect
      .poll(async () => (await measure()).scrollHeight, { timeout: 30_000 })
      .toBeGreaterThan(lines * 10)
    const geometry = await measure()
    expect(geometry.scrollHeight).toBeGreaterThan(lines * 10)
    expect(geometry.clientHeight).toBeLessThan(geometry.scrollHeight / 100)

    // A viewport plus overscan, never the file.
    expect(geometry.rendered).toBeGreaterThan(0)
    expect(geometry.rendered).toBeLessThan(300)

    // Every row one height, or the spacers lie.
    const heights = await page
      .locator('.srow')
      .evaluateAll((streamRows) => [
        ...new Set(streamRows.map((row) => Math.round(row.getBoundingClientRect().height)))
      ])
    expect(heights).toHaveLength(1)

    // These wait on main hashing ~690k lines a side, not on layout.
    const diffed = { timeout: 60_000 }
    await expect(page.locator('.status-band .band-end')).toContainText(
      lines.toLocaleString(),
      diffed
    )
    await expect(page.locator('.status-band .add')).toHaveText('1 added', diffed)
    await expect(page.locator('.status-band .del')).toContainText('1 removed', diffed)

    // One evaluateAll: two reads can straddle a Vue re-render.
    await rows.evaluate(
      (scroller, top) => {
        scroller.scrollTo({ top })
      },
      editLine * 18 - 100
    )
    const edited = page.locator('.srow', { has: page.locator('.txt.add') }).first()
    await expect(edited).toBeVisible({ timeout: 30_000 })
    // The row's text arrives on an IPC round trip after the row itself.
    const readPair = (): Promise<{ left: string; right: string }> =>
      edited.evaluateAll((editedRows) => {
        const [row] = editedRows
        const [left, right] = row ? [...row.querySelectorAll('.txt')] : []
        return { left: left?.textContent ?? '', right: right?.textContent ?? '' }
      })
    await expect
      .poll(async () => (await readPair()).right, { timeout: 30_000 })
      .toContain('THIS LINE WAS EDITED')
    const pair = await readPair()
    expect(pair.right).toContain('THIS LINE WAS EDITED')
    expect(pair.left).not.toContain('THIS LINE WAS EDITED')
    expect(pair.left).toContain(String(editLine).padStart(9, '0'))

    await rows.evaluate((scroller) => {
      scroller.scrollTo({ top: scroller.scrollHeight })
    })
    // The spacers are siblings of the rows, so the last ROW is picked from the list.
    const readEnd = (): Promise<{
      scrollTop: number
      scrollHeight: number
      clientHeight: number
      rendered: number
      lastLine: string | undefined
    }> =>
      rows.evaluate((scroller) => {
        const all = [...scroller.querySelectorAll('.srow')]
        return {
          scrollTop: scroller.scrollTop,
          scrollHeight: scroller.scrollHeight,
          clientHeight: scroller.clientHeight,
          rendered: all.length,
          lastLine: all.at(-1)?.querySelector('.ln')?.textContent.trim()
        }
      })
    // scrollTop moves at once; the window re-renders and fills from disk after,
    // and sampling early read the window parked at the edited line.
    await expect
      .poll(async () => (await readEnd()).lastLine, { timeout: 30_000 })
      .toBe(String(lines))
    const atEnd = await readEnd()
    expect(atEnd.scrollTop + atEnd.clientHeight).toBeGreaterThan(atEnd.scrollHeight - 40)
    expect(Number(atEnd.lastLine)).toBe(lines)
    expect(atEnd.rendered).toBeLessThan(300)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test('disables what a streamed comparison cannot do, and says why', async ({ app, page }) => {
  test.setTimeout(180_000)
  const dir = mkdtempSync(join(tmpdir(), 'diffbro-streamed-gate-'))
  const leftPath = join(dir, 'a.log')
  const rightPath = join(dir, 'b.log')
  bigFileAt(leftPath)
  bigFileAt(rightPath, 100)

  try {
    await openSide(app, page, 'left', leftPath)
    await openSide(app, page, 'right', rightPath)
    await expect(page.locator('.stream-mark')).toBeVisible()

    const save = page.getByRole('button', { name: 'Save', exact: true })
    const share = page.getByRole('button', { name: 'Share', exact: true })
    const copy = page.getByRole('button', { name: 'Copy diff' })

    await expect(save).toBeDisabled()
    await expect(share).toBeDisabled()
    await expect(copy).toBeDisabled()

    await expect(save).toHaveAttribute('data-tip', /Too large to save/)
    await expect(share).toHaveAttribute('data-tip', /Too large to share/)
    await expect(copy).toHaveAttribute('data-tip', /Too large to copy/)

    // The viewer registers a real scroller, so image export stays.
    await expect(page.getByRole('button', { name: 'Capture' })).toBeEnabled()
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test('a normal-sized file is NOT streamed', async ({ app, page }) => {
  const dir = mkdtempSync(join(tmpdir(), 'diffbro-small-'))
  const leftPath = join(dir, 'small-a.txt')
  const rightPath = join(dir, 'small-b.txt')
  writeFileSync(leftPath, 'alpha\nbeta\ngamma\n')
  writeFileSync(rightPath, 'alpha\nZEBRA\ngamma\n')

  try {
    await openSide(app, page, 'left', leftPath)
    await openSide(app, page, 'right', rightPath)

    await expect(page.locator('.diff-container')).toBeVisible()
    await expect(page.locator('.stream-mark')).toHaveCount(0)
    await expect(page.getByRole('button', { name: 'Save', exact: true })).toBeEnabled()
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})
